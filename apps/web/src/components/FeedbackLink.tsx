// One-tap feedback straight to the founder's inbox — the v0 experiment
// runs on honest reactions, so giving one must never require remembering
// which address to find.
const EMAIL = "mindfulverse.app@gmail.com";
const GREETING = "Salaam alaykum warahmatullah wabarakatuh!\n\n";

export const feedbackHref = (subject: string): string =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(GREETING)}`;

export default function FeedbackLink({
  // Per-surface subject: identifies which moment prompted the message
  // without having to ask.
  subject = "Feedback on MindfulVerse",
  label = "Send feedback",
}: {
  subject?: string;
  label?: string;
}) {
  return (
    <a
      href={feedbackHref(subject)}
      className="soft"
      style={{ fontSize: ".9rem", textDecoration: "underline" }}
    >
      {label}
    </a>
  );
}
