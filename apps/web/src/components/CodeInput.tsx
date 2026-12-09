import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";

const LENGTH = 6;

/** The 6-digit code from an email, one box a digit. It is a single field, so
 *  pasting and the phone's own suggestion fill it at once. */
export default function CodeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor="account-code">
        Code from the email
      </label>
      <OTPInput
        id="account-code"
        value={value}
        onChange={onChange}
        maxLength={LENGTH}
        minLength={LENGTH}
        pattern={REGEXP_ONLY_DIGITS}
        pasteTransformer={(text) => text.replaceAll(/\D/gu, "")}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        containerClassName="code-boxes"
        render={({ slots }) =>
          slots.map((slot, i) => (
            <span
              key={i}
              className={slot.isActive ? "code-box is-active" : "code-box"}
            >
              {slot.char}
              {slot.hasFakeCaret && <i />}
            </span>
          ))
        }
      />
    </div>
  );
}
