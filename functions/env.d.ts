// What the edge functions get from Deno that the Node type checker can't see.
declare const Deno: {
  env: { get(key: string): string | undefined };
  resolveDns(host: string, type: "A" | "AAAA"): Promise<string[]>;
};

declare module "npm:@insforge/sdk" {
  export * from "@insforge/sdk";
}

declare module "npm:web-push" {
  const webpush: {
    setVapidDetails(
      subject: string,
      publicKey: string,
      privateKey: string
    ): void;
    sendNotification(
      subscription: {
        endpoint: string;
        keys: { auth: string; p256dh: string };
      },
      payload: string,
      options?: { TTL?: number; timeout?: number }
    ): Promise<unknown>;
  };
  export default webpush;
}
