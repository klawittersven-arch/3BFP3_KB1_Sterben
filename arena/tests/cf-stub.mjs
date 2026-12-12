// Nur für Tests ohne wrangler: ersetzt das Modul „cloudflare:workers“ durch einen kleinen Nachbau.
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') {
    return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true };
  }
  return next(specifier, context);
}
