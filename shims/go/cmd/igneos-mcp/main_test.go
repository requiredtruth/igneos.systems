package main

import (
 "bytes"
 "encoding/json"
 "errors"
 "strings"
 "testing"
)
func TestPaymentPreservation(t *testing.T){
 count:=0
 b:=bridge{send:func(body []byte,v string, _ string) (int,string,[]byte,string, error){
 count++
 switch count {
 case 1:return 200,"application/json",[]byte(`{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-11-25"}}`), "", nil
 case 2:if v!="2025-11-25"{t.Fatal("protocol")};return 200,"application/json",[]byte(`{"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"fixture","_meta":{"x402/price":"0.002"}}]}}`), "", nil
 case 3:return 200,"application/json",[]byte(`{"jsonrpc":"2.0","id":3,"result":{"isError":true,"structuredContent":{"accepts":[{"amount":"2000"}]}}}`), "", nil
 case 4:if !bytes.Contains(body,[]byte(`"x402/payment":{"fixture":true}`)){t.Fatal("lost payment")};return 200,"application/json",[]byte(`{"jsonrpc":"2.0","id":4,"result":{"_meta":{"x402/payment-response":{"success":true}}}}`), "", nil
 default:t.Fatal("unexpected call");return 0,"",nil, "", nil
 }
 }}
 for _,tc:=range []struct{input,want string}{
 {`{"jsonrpc":"2.0","id":1,"method":"initialize"}`,"2025-11-25"},
 {`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,"x402/price"},
 {`{"jsonrpc":"2.0","id":3,"method":"tools/call"}`,"2000"},
 {`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"_meta":{"x402/payment":{"fixture":true}}}}`,"x402/payment-response"},
 }{out:=b.handle([]byte(tc.input));if !json.Valid(out)||!bytes.Contains(out,[]byte(tc.want)){t.Fatalf("bad output %s",out)}}
}
func TestSignedFailureNoRetry(t *testing.T){
 count:=0
 b:=bridge{send:func([]byte,string, string) (int,string,[]byte,string, error){count++;return 0,"",nil, "", errors.New("offline")}}
 out:=b.handle([]byte(`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"_meta":{"x402/payment":{"fixture":true}}}}`))
 if count!=1||!bytes.Contains(out,[]byte("outcome unknown")){t.Fatal(string(out))}
}
func TestBoundaries(t *testing.T){
 count:=0
 b:=bridge{send:func([]byte,string, string) (int,string,[]byte,string, error){count++;return 202,"",nil, "", nil}}
 if b.handle([]byte(`{"jsonrpc":"2.0","method":"notifications/initialized"}`))!=nil{t.Fatal("notification response")}
 if !bytes.Contains(b.handle([]byte("bad")),[]byte("-32700")){t.Fatal("parse")}
 if !bytes.Contains(b.handle(bytes.Repeat([]byte("x"),maxRequest+1)),[]byte("-32600")){t.Fatal("bound")}
 var output bytes.Buffer
 if err:=run(strings.NewReader(strings.Repeat("x",maxRequest+100)+"\nbad\n"),&output,&b);err!=nil{t.Fatal(err)}
 if !strings.Contains(output.String(),"-32600")||!strings.Contains(output.String(),"-32700")||count!=1{t.Fatal(output.String())}
 b.send=func([]byte,string, string) (int,string,[]byte,string, error){return 302,"",nil, "", nil}
 if !bytes.Contains(b.handle([]byte(`{"jsonrpc":"2.0","id":1,"method":"ping"}`)),[]byte("-32000")){t.Fatal("redirect")}
}

func TestHTTPPaymentChallenge(t *testing.T) {
 challenge := []byte(`{"x402Version":2,"accepts":[{"amount":"2000"}]}`)
 calls := 0
 b := bridge{send: func([]byte, string, string) (int, string, []byte, string, error) {
  calls++
  return 402, "application/json", challenge, "", nil
 }}
 unsigned := b.handle([]byte(`{"jsonrpc":"2.0","id":1,"method":"tools/call"}`))
 if !bytes.Contains(unsigned, challenge) { t.Fatalf("challenge lost: %s", unsigned) }
 signed := b.handle([]byte(`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"_meta":{"x402/payment":{}}}}`))
 if !strings.Contains(string(signed), "outcome unknown") || calls != 2 {
  t.Fatalf("signed request did not fail safely: %s, calls=%d", signed, calls)
 }
}

func TestInvalidUTF8(t *testing.T) {
 calls := 0
 bad := func(left, right string) []byte { return append(append([]byte(left), 0xff), []byte(right)...) }
 b := bridge{send: func([]byte, string, string) (int, string, []byte, string, error) {
  calls++
  return 200, "application/json", bad("{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":\"", "\"}"), "", nil
 }}
 if got := b.handle(bad("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"", "\"}")); !bytes.Contains(got, []byte("Parse error")) || calls != 0 {
  t.Fatalf("invalid request reached upstream: %s", got)
 }
 req := []byte("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"_meta\":{\"x402/payment\":{}}}}")
 if got := b.handle(req); !bytes.Contains(got, []byte("outcome unknown")) || calls != 1 {
  t.Fatalf("invalid signed response was not safely rejected: %s", got)
 }
 if challengeObject(bad("{\"x402Version\":2,\"note\":\"", "\"}")) {
  t.Fatal("accepted invalid UTF-8 challenge")
 }
}

func TestReinitializationClearsProtocolVersion(t *testing.T) {
 calls := 0
 expected := []string{"", "2025-11-25", "", ""}
 b := bridge{send: func(_ []byte, version string, _ string) (int, string, []byte, string, error) {
  if version != expected[calls] { t.Fatalf("call %d used version %q", calls, version) }
  calls++
  result := "{}"
  if calls == 1 { result = "{\"protocolVersion\":\"2025-11-25\"}" }
  return 200, "application/json", []byte("{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":" + result + "}"), "", nil
 }}
 for _, method := range []string{"initialize", "ping", "initialize", "ping"} {
  b.handle([]byte("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"" + method + "\"}"))
 }
 if calls != len(expected) { t.Fatalf("expected %d calls, got %d", len(expected), calls) }
}

func TestSessionExpiryDoesNotRetrySignedCall(t *testing.T) {
 calls := 0
 b := bridge{send: func(_ []byte, version, session string) (int, string, []byte, string, error) {
  calls++
  switch calls {
  case 1:
   if version != "" || session != "" { t.Fatal("initialize included stale headers") }
   return 200, "application/json", []byte(`{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-11-25"}}`), "session-1", nil
  case 2:
   if version != "2025-11-25" || session != "session-1" { t.Fatal("missing negotiated headers") }
   return 404, "", nil, "", nil
  default:
   t.Fatal("signed call was retried")
   return 0, "", nil, "", nil
  }
 }}
 b.handle([]byte(`{"jsonrpc":"2.0","id":1,"method":"initialize"}`))
 result := b.handle([]byte(`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"_meta":{"x402/payment":{}}}}`))
 if !bytes.Contains(result, []byte("outcome unknown")) || b.sessionID != "" || b.version != "" {
  t.Fatalf("expiry was not safely handled: %s", result)
 }
}
