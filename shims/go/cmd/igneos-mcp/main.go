package main

import (
 "bufio"
 "bytes"
 "context"
 "encoding/base64"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "mime"
 "net/http"
 "os"
 "regexp"
 "time"
 "unicode/utf8"
)

const endpoint = "https://igneos.systems/mcp.php"
const maxRequest = 65536
const maxResponse = 8 * 1024 * 1024

type transport func([]byte, string, string) (int, string, []byte, string, error)
type bridge struct { send transport; version, sessionID string }
var versionPattern = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

var sessionPattern = regexp.MustCompile("^[\\x21-\\x7e]{1,256}$")

func send(body []byte, version, sessionID string) (int,string,[]byte,string,error) {
 ctx,cancel := context.WithTimeout(context.Background(),30*time.Second)
 defer cancel()
 req,err:=http.NewRequestWithContext(ctx,http.MethodPost,endpoint,bytes.NewReader(body))
 if err!=nil{return 0,"",nil,"",err}
 req.Header.Set("Content-Type","application/json")
 req.Header.Set("Accept","application/json, text/event-stream")
 if version!="" { req.Header.Set("MCP-Protocol-Version",version) }
 if sessionID!="" { req.Header.Set("Mcp-Session-Id",sessionID) }
 client:=&http.Client{Transport:&http.Transport{},CheckRedirect:func(*http.Request,[]*http.Request)error{return http.ErrUseLastResponse}}
 defer client.CloseIdleConnections()
 resp,err:=client.Do(req)
 if err!=nil{return 0,"",nil,"",err}
 defer resp.Body.Close()
 data,err:=io.ReadAll(io.LimitReader(resp.Body,maxResponse+1))
 if err!=nil{return 0,"",nil,"",err}
 if len(data)>maxResponse{return 0,"",nil,"",errors.New("oversize response")}
 if resp.StatusCode==http.StatusPaymentRequired {
  challenge:=resp.Header.Get("Payment-Required")
  if challenge!=""&&len(challenge)<=maxRequest {
   decoded,e:=base64.StdEncoding.DecodeString(challenge)
   if e==nil&&challengeObject(decoded){data=decoded}
  }
 }
 return resp.StatusCode,resp.Header.Get("Content-Type"),data,resp.Header.Get("Mcp-Session-Id"),nil
}
func challengeObject(data []byte) bool {
 var object map[string]json.RawMessage
 return len(data)<=maxResponse&&utf8.Valid(data)&&json.Unmarshal(data,&object)==nil&&object!=nil
}
func rpcError(id json.RawMessage,code int,message string) []byte {
 if len(id)==0 {id=json.RawMessage("null")}
 b,_:=json.Marshal(map[string]any{"jsonrpc":"2.0","id":id,"error":map[string]any{"code":code,"message":message}})
 return b
}
func validID(id json.RawMessage) bool {
 if len(id)==0{return false}
 if bytes.Equal(id,[]byte("null")){return true}
 var s string
 if id[0]=='"' {return json.Unmarshal(id,&s)==nil}
 var n int64
 return json.Unmarshal(id,&n)==nil && n>=-9007199254740991 && n<=9007199254740991
}
func sameID(a,b json.RawMessage) bool {
 if !validID(a)||!validID(b){return false}
 if a[0]=='"' && b[0]=='"' {
  var x,y string
  return json.Unmarshal(a,&x)==nil && json.Unmarshal(b,&y)==nil && x==y
 }
 return bytes.Equal(a,b)
}
func (b *bridge) handle(body []byte) []byte {
 if len(body)>maxRequest{return rpcError(nil,-32600,"Request too large")}
 if !utf8.Valid(body)||!json.Valid(body){return rpcError(nil,-32700,"Parse error")}
 var msg map[string]json.RawMessage
 if json.Unmarshal(body,&msg)!=nil || msg==nil{return rpcError(nil,-32600,"Invalid request")}
 var protocol,method string
 id,hasID:=msg["id"]
 if json.Unmarshal(msg["jsonrpc"],&protocol)!=nil||protocol!="2.0"||json.Unmarshal(msg["method"],&method)!=nil||method==""||(hasID&&!validID(id)){return rpcError(nil,-32600,"Invalid request")}
 var params struct{Meta map[string]json.RawMessage `json:"_meta"`}
 _=json.Unmarshal(msg["params"],&params)
 pay:=params.Meta["x402/payment"]
 signed:=method=="tools/call"&&len(pay)>0&&!bytes.Equal(pay,[]byte("null"))
 fail:=func() []byte {
  if !hasID {fmt.Fprintln(os.Stderr,"Igneos MCP notification transport failed.");return nil}
  if signed{return rpcError(id,-32000,"Payment outcome unknown. Reconcile the original authorization before authorizing another payment.")}
  return rpcError(id,-32000,"Remote MCP transport unavailable or response invalid.")
 }
 version,sessionID:=b.version,b.sessionID
 if method=="initialize"{version,sessionID="",""}
 status,kind,data,issuedSession,err:=b.send(body,version,sessionID)
 if err!=nil{return fail()}
 if status==http.StatusNotFound&&sessionID!="" {
  b.version,b.sessionID="",""
  if !signed&&hasID{return rpcError(id,-32000,"MCP session expired; initialize again.")}
  return fail()
 }
 if !hasID{if status!=202&&status!=204{return fail()};return nil}
 if status==http.StatusPaymentRequired&&method=="tools/call"&&!signed&&challengeObject(data) {
  reply,_:=json.Marshal(map[string]any{"jsonrpc":"2.0","id":id,"result":map[string]any{
   "isError":true,"content":[]map[string]string{{"type":"text","text":"Payment required."}},
   "structuredContent":json.RawMessage(data),
  }})
  return reply
 }
 media,_,err:=mime.ParseMediaType(kind)
 if status!=200||err!=nil||media!="application/json"||len(data)>maxResponse||!utf8.Valid(data){return fail()}
 var reply map[string]json.RawMessage
 var responseProtocol string
 if json.Unmarshal(data,&reply)!=nil||json.Unmarshal(reply["jsonrpc"],&responseProtocol)!=nil||responseProtocol!="2.0"||!sameID(reply["id"],id){return fail()}
 result,hasResult:=reply["result"];_,hasError:=reply["error"]
 if hasResult==hasError{return fail()}
 if method=="initialize"&&hasResult {
  b.version,b.sessionID="",""
  if sessionPattern.MatchString(issuedSession){b.sessionID=issuedSession}
  var r struct{Version string `json:"protocolVersion"`}
  if json.Unmarshal(result,&r)==nil&&versionPattern.MatchString(r.Version){b.version=r.Version}
 }
 var compact bytes.Buffer
 if json.Compact(&compact,data)!=nil{return fail()}
 return compact.Bytes()
}
func run(input io.Reader,output io.Writer,b *bridge) error {
 r:=bufio.NewReaderSize(input,maxRequest+2)
 for{
  line,err:=r.ReadSlice('\n')
  if len(line)>0 {
   var reply []byte
   if err==bufio.ErrBufferFull {
    for err==bufio.ErrBufferFull {_,err=r.ReadSlice('\n')}
    reply=rpcError(nil,-32600,"Request too large")
   }else{
    line=bytes.TrimSuffix(line,[]byte("\n"))
    line=bytes.TrimSuffix(line,[]byte("\r"))
    if len(line)>0{reply=b.handle(line)}
   }
   if reply!=nil{if _,e:=fmt.Fprintln(output,string(reply));e!=nil{return e}}
  }
  if err==io.EOF{return nil}
  if err!=nil{return err}
 }
}
func main(){if err:=run(os.Stdin,os.Stdout,&bridge{send:send});err!=nil{fmt.Fprintln(os.Stderr,"Igneos MCP stdio failure.");os.Exit(1)}}
