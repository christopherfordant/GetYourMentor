import { spawn } from "node:child_process";
import { resolve } from "node:path";

const port = "3012";
const baseUrl = `http://127.0.0.1:${port}`;
const nextBin = resolve(process.cwd(), "node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "start", "--port", port], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: port,
    // Même si le flag fuit dans l’environnement, le runtime production doit rester fermé.
    GETYOURMENTOR_ALLOW_DEMO: "true",
    SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    SESSION_SECRET: "",
    PAYMENT_PROVIDER: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    RESEND_API_KEY: "",
    RESEND_FROM_EMAIL: "",
    LEGAL_ENTITY_NAME: "",
    LEGAL_ENTITY_ADDRESS: "",
    LEGAL_CONTACT_EMAIL: "",
    LEGAL_REGISTRATION: "",
    LEGAL_DIRECTOR_NAME: "",
    LEGAL_CONTENT_APPROVED: "false",
  },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
child.stdout.on("data", (chunk) => { output += chunk.toString(); });
child.stderr.on("data", (chunk) => { output += chunk.toString(); });

async function waitForServer() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.status > 0) return;
    } catch {
      // Le serveur n’est pas encore prêt.
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  throw new Error(`Serveur de smoke test non disponible.\n${output}`);
}

async function assertResponse(path, predicate, description) {
  const response = await fetch(`${baseUrl}${path}`);
  const body = await response.text();
  if (!predicate(response, body)) {
    throw new Error(`${description} (HTTP ${response.status})`);
  }
}

try {
  await waitForServer();
  await assertResponse(
    "/api/health",
    (response, body) => response.status === 503 && /degraded/i.test(body),
    "La santé production doit être dégradée sans services réels",
  );
  for (const route of ["/creneau", "/paiement"]) {
    await assertResponse(route, (response, body) => response.status === 200 && /indisponible/i.test(body), `La route ${route} doit refuser les données de démonstration`);
  }
  await assertResponse(
    "/recapitulatif",
    (response, body) => response.status === 200 && body.includes("data-recap-name") && !/Steven Fordant|Coach Démo/i.test(body),
    "Le récapitulatif SSR ne doit exposer aucune donnée de fixture",
  );
  await assertResponse("/coach?coach=Steven%20Fordant", (response, body) => response.status === 200 && body.includes("data-coach-unavailable") && !body.includes("data-booking-bio"), "La fiche SSR doit attendre un vrai catalogue sans profil fictif");
  await assertResponse("/api/coaches/steven-fordant", response => response.status === 503, "Le profil API doit rester fermé sans services configurés");
  await assertResponse("/api/structures/offers", response => response.status === 503, "Les offres structure sont fermées hors démo");
  await assertResponse("/structures", response => response.status === 404, "La page structure démo est absente en production");
  await assertResponse(
    "/coachs",
    (response, body) => response.status === 200 && !body.includes("Steven Fordant"),
    "Le catalogue production ne doit pas exposer un coach de démonstration",
  );
  console.log("Production safety smoke: PASS");
} finally {
  child.kill();
}
