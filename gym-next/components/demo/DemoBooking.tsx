"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./DemoBooking.module.css";

type Slot = { key: string; dayOffset: number; startsAtUtc: string; durationMinutes: number };
type Coach = { fixtureKey: string; name: string; sport: string; city: string; service: string; priceCents: number; slots: Slot[] };
type Reservation = { id: string; coachName: string; sport: string; service: string; appointmentAt: string; status: "accepted"; approvalMode: "simulated"; priceCents: number; paymentStatus: "not_started" | "simulated_confirmed"; createdAt: string };
type ApiFailure = { error?: string };
export type DemoBookingStep = "intro" | "coaches" | "coach" | "reservation" | "payment" | "return";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", headers: { "Content-Type": "application/json", ...init?.headers } });
  const body = await response.json().catch(() => ({})) as T & ApiFailure;
  if (!response.ok) throw new Error(body.error || "Une erreur est survenue. Réessayez.");
  return body;
}

function formatPrice(cents: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

function formatTemplate(slot: Slot) {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + slot.dayOffset));
  const day = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(date);
  return `${day} à ${slot.startsAtUtc.slice(0, 5)} UTC · ${slot.durationMinutes} min`;
}

function formatAppointment(value: string) {
  return `${new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(new Date(value))} UTC`;
}

const steps = [
  { href: "/demo", label: "Départ" }, { href: "/demo/coaches", label: "Coach" },
  { href: "/demo/reservation", label: "Réservation" }, { href: "/demo/paiement", label: "Paiement test" },
];

export default function DemoBooking({ step, fixtureKey, reservationId }: {
  step: DemoBookingStep; fixtureKey?: string; reservationId?: string;
}) {
  const router = useRouter();
  const [active, setActive] = useState(false);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [slotKey, setSlotKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "pending" | "expired" | "error" | null>(null);

  const loadPrivateState = useCallback(async () => {
    const session = await request<{ active: boolean }>("/api/demo/session");
    setActive(session.active);
    if (!session.active) {
      setCoaches([]); setReservations([]);
      return false;
    }
    const [catalog, mine] = await Promise.all([
      request<{ coaches: Coach[] }>("/api/demo/catalog"),
      request<{ reservations: Reservation[] }>("/api/demo/reservations"),
    ]);
    setCoaches(catalog.coaches);
    setReservations(mine.reservations);
    return true;
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        if (new URLSearchParams(window.location.search).get("erased") === "1") {
          setNotice("Votre session et ses données ont été effacées. Les profils fictifs partagés sont conservés.");
        }
        if (new URLSearchParams(window.location.search).get("payment") === "cancelled") {
          setNotice("Le Checkout test a été fermé. Aucun paiement n’a été confirmé ; votre réservation reste disponible.");
        }
        const hasSession = await loadPrivateState();
        if (step === "return" && hasSession) {
          const query = new URLSearchParams(window.location.search);
          const id = query.get("reservationId");
          const checkoutId = query.get("session_id");
          if (!id || !checkoutId) setPaymentStatus("error");
          else {
            try {
              const result = await request<{ status: "paid" | "pending" | "expired" }>(
                `/api/demo/payment/status?reservationId=${encodeURIComponent(id)}&session_id=${encodeURIComponent(checkoutId)}`,
              );
              if (mounted) setPaymentStatus(result.status);
            } catch { if (mounted) setPaymentStatus("error"); }
          }
        }
      } catch (cause) {
        if (!mounted) return;
        const message = cause instanceof Error ? cause.message : "La démonstration est indisponible.";
        setUnavailable(/configur/i.test(message)); setError(message);
      } finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [loadPrivateState, step]);

  const selectedCoach = useMemo(() => coaches.find((coach) => coach.fixtureKey === fixtureKey), [coaches, fixtureKey]);
  const selectedSlot = selectedCoach?.slots.find((slot) => slot.key === slotKey) ?? selectedCoach?.slots[0];
  const selectedReservation = useMemo(() => reservationId
    ? reservations.find((item) => item.id === reservationId)
    : reservations[0], [reservations, reservationId]);

  async function start() {
    setBusy(true); setError("");
    try {
      await request("/api/demo/session", { method: "POST", body: "{}" });
      router.push("/demo/coaches");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Impossible de démarrer la session."); }
    finally { setBusy(false); }
  }

  async function book() {
    if (!selectedCoach || !selectedSlot) return;
    setBusy(true); setError("");
    try {
      const result = await request<{ reservationId: string }>("/api/demo/reservations", {
        method: "POST", body: JSON.stringify({ fixtureKey: selectedCoach.fixtureKey, slotKey: selectedSlot.key, idempotencyKey: crypto.randomUUID() }),
      });
      router.push(`/demo/reservations/${result.reservationId}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "La réservation n’a pas abouti."); }
    finally { setBusy(false); }
  }

  async function pay() {
    if (!selectedReservation) return;
    setBusy(true); setError("");
    try {
      const result = await request<{ checkoutUrl: string; paymentMode: "stripe_test" }>("/api/demo/payment", {
        method: "POST", body: JSON.stringify({ reservationId: selectedReservation.id }),
      });
      if (result.paymentMode !== "stripe_test" || !result.checkoutUrl.startsWith("https://checkout.stripe.com/")) {
        throw new Error("Le Checkout test n’a pas pu être ouvert en sécurité.");
      }
      window.location.assign(result.checkoutUrl);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Le Checkout test n’est pas disponible."); setBusy(false); }
  }

  async function erase() {
    if (!window.confirm("Effacer cette session et ses réservations de démonstration ? Les profils fictifs partagés seront conservés.")) return;
    setBusy(true); setError("");
    try {
      await request("/api/demo/session", { method: "DELETE", body: "{}" });
      router.replace("/demo?erased=1");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "L’effacement n’a pas pu être confirmé."); setBusy(false); }
  }

  const title = step === "intro" ? "Votre parcours sportif de démonstration"
    : step === "coaches" ? "Choisir un coach"
      : step === "coach" ? "Profil du coach et créneaux"
        : step === "return" ? "Résultat du paiement test"
          : step === "payment" ? "Paiement de démonstration"
            : "Récapitulatif de la réservation";

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <nav className={styles.breadcrumb} aria-label="Fil d’Ariane">
          <Link href="/">GetYourMentor</Link><span aria-hidden="true">/</span>
          <Link href="/demo">Parcours sportif</Link><span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span><span className={styles.demoTag}>Démonstration</span>
        </nav>
        <header className={styles.hero}>
          <p className={styles.eyebrow}>PARCOURS SPORTIF · ENVIRONNEMENT DE DÉMONSTRATION</p>
          <h1>{title}</h1>
          <p>Parcourez GetYourMentor comme un sportif : découvrez les profils fictifs, choisissez un créneau, puis ouvrez Stripe Checkout en mode test.</p>
          <div className={styles.persona}><span>PERSONA DE TEST</span><strong>Camille · sportif fictif</strong><p>Aucun compte nominatif, e-mail ou renseignement personnel n’est demandé.</p></div>
          <div className={styles.notice}><strong>Aucun paiement réel.</strong> Le coach accepte automatiquement la demande dans ce scénario. Utilisez uniquement des données de carte de test sur la page Stripe ; n’utilisez jamais une vraie carte. Aucun coach réel ni aucune IA ne prend de décision.</div>
        </header>

        {step !== "return" && <nav className={styles.stepNav} aria-label="Étapes du parcours"><ol>{steps.map((item, index) => <li key={item.href} aria-current={
          (step === "intro" && index === 0) || (step === "coaches" && index === 1) || (step === "coach" && index === 1)
            || (step === "reservation" && index === 2) || (step === "payment" && index === 3) ? "step" : undefined
        }><Link href={item.href}>{String(index + 1).padStart(2, "0")} · {item.label}</Link></li>)}</ol></nav>}

        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p className={styles.success} role="status">{notice}</p>}
        {loading ? <p className={styles.status} role="status">Vérification de votre session…</p> : unavailable ? (
          <section className={styles.startCard} aria-labelledby="unavailable-title"><span className={styles.step}>!</span><div><h2 id="unavailable-title">Parcours indisponible sur cet environnement</h2><p>La connexion de démonstration n’est pas configurée ici. Aucune session ni donnée n’a été créée.</p></div><Link className={styles.secondary} href="/">Retour au site</Link></section>
        ) : !active && step !== "intro" ? (
          <section className={styles.startCard} aria-labelledby="resume-title"><span className={styles.step}>01</span><div><h2 id="resume-title">Démarrer une session temporaire</h2><p>La session anonyme permet de retrouver votre réservation pendant 24 heures et peut être effacée à tout moment.</p></div><Link className={styles.primary} href="/demo">Commencer</Link></section>
        ) : step === "intro" ? (
          <section className={styles.startCard} aria-labelledby="start-title"><span className={styles.step}>01</span><div><h2 id="start-title">{active ? "Reprendre votre parcours" : "Démarrer votre session de test"}</h2><p>Une session anonyme et isolée conserve vos réservations sur cet appareil pendant 24 heures. Vous pouvez l’effacer à tout moment.</p></div>{active ? <Link className={styles.primary} href="/demo/coaches">Continuer vers les coachs</Link> : <button className={styles.primary} onClick={start} disabled={busy}>{busy ? "Préparation…" : "Commencer le parcours"}</button>}</section>
        ) : step === "coaches" ? (
          <section className={styles.panel} aria-labelledby="coach-list-title"><span className={styles.step}>02</span><h2 id="coach-list-title">Coach disponibles pour la démonstration</h2>
            {coaches.length ? <div className={styles.coachList}>{coaches.map((coach) => <article key={coach.fixtureKey} className={styles.coachCard}><div className={styles.avatar} aria-hidden="true">{coach.sport.slice(0, 1)}</div><div><h3>{coach.name}</h3><p>{coach.sport} · {coach.service} · {coach.city}</p><small>Profil fictif · créneaux de démonstration</small></div><strong>{formatPrice(coach.priceCents)}<small> / séance</small><Link className={styles.coachLink} href={`/demo/coaches/${coach.fixtureKey}`}>Voir le profil</Link></strong></article>)}</div>
              : <p>Aucun profil fictif n’est disponible pour le moment.</p>}</section>
        ) : step === "coach" ? (
          <section className={styles.panel} aria-labelledby="coach-detail-title"><span className={styles.step}>02</span>{selectedCoach ? <>
            <h2 id="coach-detail-title">{selectedCoach.name} · {selectedCoach.sport}</h2><p>{selectedCoach.service} · {selectedCoach.city}</p>
            <div className={styles.coachCard}><div className={styles.avatar} aria-hidden="true">{selectedCoach.sport.slice(0, 1)}</div><div><h3>Profil fictif de démonstration</h3><p>Le coach accepte automatiquement la demande dans ce scénario de test.</p></div><strong>{formatPrice(selectedCoach.priceCents)}<small> / séance</small></strong></div>
            <h3 className={styles.subheading}>Choisissez un créneau</h3>
            {selectedCoach.slots.length ? <fieldset className={styles.slotList}><legend className={styles.label}>Créneaux de démonstration</legend>{selectedCoach.slots.map((slot) => <label key={slot.key} className={`${styles.slot} ${(slotKey || selectedCoach.slots[0].key) === slot.key ? styles.slotSelected : ""}`}><input type="radio" name="slot" value={slot.key} checked={(slotKey || selectedCoach.slots[0].key) === slot.key} onChange={() => setSlotKey(slot.key)} /><span>{formatTemplate(slot)}</span></label>)}</fieldset> : <p>Aucun créneau de démonstration n’est disponible pour ce profil.</p>}
            <button className={styles.primary} onClick={book} disabled={busy || !selectedSlot}>{busy ? "Réservation…" : "Réserver ce créneau"}</button>
            <p className={styles.helper}>La réservation reste liée à votre session de démonstration. L’acceptation est simulée, sans coach réel.</p>
          </> : <><h2 id="coach-detail-title">Ce profil n’est pas disponible</h2><p>Choisissez un profil du catalogue de démonstration.</p><Link className={styles.secondary} href="/demo/coaches">Retour aux coachs</Link></>}</section>
        ) : step === "reservation" || step === "payment" ? (
          <section className={styles.panel} aria-labelledby="reservation-title"><span className={styles.step}>03</span><h2 id="reservation-title">Votre réservation</h2>
            {selectedReservation ? <article className={styles.reservation}><div className={styles.reservationHeader}><div><h3>{selectedReservation.sport} avec {selectedReservation.coachName}</h3><p>{selectedReservation.service}</p></div><span className={styles.badge}>Acceptée · simulation</span></div><p><strong>Créneau :</strong> {formatAppointment(selectedReservation.appointmentAt)}</p><p><strong>Montant affiché :</strong> {formatPrice(selectedReservation.priceCents)}</p>
              {selectedReservation.paymentStatus === "simulated_confirmed" ? <p className={styles.paid}>Paiement de test déjà confirmé. Aucun paiement réel n’a été effectué.</p> : <><p className={styles.helper}>Étape suivante : ouverture de la page Stripe Checkout en mode test. Les données de carte sont saisies uniquement chez Stripe.</p><button className={styles.primary} onClick={pay} disabled={busy}>{busy ? "Ouverture du Checkout…" : "Continuer vers Stripe Checkout (test)"}</button></>}
            </article> : <><p className={styles.empty}>Cette réservation est introuvable dans votre session.</p><Link className={styles.secondary} href="/demo/coaches">Choisir un coach</Link></>}</section>
        ) : (
          <section className={styles.panel} aria-labelledby="payment-result-title"><span className={styles.step}>04</span><h2 id="payment-result-title">Vérification du paiement Stripe test</h2>
            {paymentStatus === "paid" ? <p className={styles.paid} role="status">Paiement de démonstration confirmé par Stripe en mode test. Aucun paiement réel n’a été effectué. La réservation a été conservée dans votre session.</p>
              : paymentStatus === "pending" ? <p className={styles.status} role="status">Stripe n’a pas encore confirmé le paiement. Aucun paiement n’est enregistré comme terminé.</p>
                : paymentStatus === "expired" ? <p className={styles.status} role="status">Cette session Checkout test a expiré. La réservation est conservée ; vous pouvez revenir au récapitulatif.</p>
                  : paymentStatus === "error" ? <p className={styles.error} role="alert">Le résultat n’a pas pu être vérifié. Ne considérez pas le paiement comme confirmé.</p>
                    : <p className={styles.status} role="status">Vérification du résultat auprès du serveur…</p>}
            {reservationId && <Link className={styles.secondary} href={`/demo/reservations/${reservationId}`}>Revenir à la réservation</Link>}
          </section>
        )}

        {active && <section className={styles.erase}><div><h2>Terminer votre essai</h2><p>Effacez les données de cette session. Les coachs fictifs partagés ne seront pas supprimés.</p></div><button className={styles.secondary} onClick={erase} disabled={busy}>Effacer mes données de démonstration</button></section>}
        <footer className={styles.footer}>Démonstration isolée · Session temporaire de 24 h · Paiement Stripe test · Aucun transfert ni paiement réel</footer>
      </div>
    </main>
  );
}
