# Amazon Bedrock AgentCore Gateway: connect Igneos

Igneos offers paid data and calculation tools through a public MCP endpoint. This guide describes how to configure a buyer's own AgentCore Gateway; it is not an AWS Marketplace listing or a claim of an AWS partnership. AgentCore infrastructure may incur separate AWS charges.

## Add an external MCP target

1. In your AWS account, create an AgentCore Gateway using MCP and authenticated inbound access (IAM or an appropriate OAuth setup). Restrict access to your authorized agent.
2. Add an external **MCP server** target named `igneos`, with endpoint `https://igneos.systems/mcp.php`. Use the MCP server target, not a generic OpenAPI conversion. Choose **No authorization** for outbound authentication to this public discovery endpoint; this does not remove the x402 payment requirement for execution.
3. Use MCP protocol 2025-11-25 or 2025-06-18 and synchronize the target. Check that synchronization succeeds before exposing it to an agent.
4. Connect an authenticated MCP client to the gateway. Initialize, complete the initialized notification, and request `tools/list`, following all cursors. Use the tool names returned by the gateway rather than assuming its name prefix. Compare the discovered tools to the [Igneos public catalog](https://igneos.systems/openapi.json).

AWS documentation: [create a gateway](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-building.html), [external MCP targets](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-target-MCPservers.html), [using the gateway](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-using.html).

## Payment compatibility checklist

Discovery is not a paid tool invocation. Before allowing an agent to spend:

- With automatic payment disabled, select one read-only tool and call it with the published example arguments. It must return the exact x402 V2 payment challenge, not a successful free result.
- Compare the quote's resource, native USDC asset, chain, recipient and atomic amount against the direct Igneos quote. Never substitute a cached or rounded price. If gateway discovery omits price metadata, obtain the direct quote.
- A compatible client signs the exact terms locally under explicit per-call and session limits. Igneos MCP accepts the signed PaymentPayload in `params._meta["x402/payment"]`; the receipt is returned in `result._meta["x402/payment-response"]`. Confirm that the gateway preserves both before using this path for paid calls. Never place a private key in tool arguments, gateway configuration, or logs.
- If a signed call times out, treat the outcome as unknown and reconcile before any further purchase. Do not automatically retry it.

AWS offers its own [payment service](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/payments.html), but generic x402 support does not establish compatibility with these specific MCP metadata fields. This guide was reviewed against the public AWS documentation and Igneos connector contract on 2026-12-06; an authenticated AgentCore target and paid call through it have not been tested. Keep payment disabled on this gateway path until verified.

## Direct payment path

If the gateway drops the challenge, payment metadata or receipt, use the direct Igneos Node.js client instead. With Node.js 22 or newer:

```sh
npx -y github:requiredtruth/igneos.systems --doctor
npx -y github:requiredtruth/igneos.systems --list-tools --refresh
```

These commands discover tools without buying anything. Follow the [first paid call guide](../FIRST-PAID-CALL.md) for wallet setup, an unsigned quote, explicit budget limits, and one authorized purchase. You can also use the [local MCP connector](npm/README.md) within your agent application. Do not route an unsigned or failed paid request through a second path automatically.

For a sample with required inputs, follow the [Compensation Budget unsigned quote and input recovery](../FIRST-PAID-CALL.md#compensation-budget-check-your-inputs-before-paying).
