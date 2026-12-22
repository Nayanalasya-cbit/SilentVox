// Initials avatar with a colour picked from the name, so each creator is
// recognisable without needing profile-picture uploads.
const HUES = [205, 160, 32, 280, 340, 95, 15, 250];

const hueFor = (name = "") => HUES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % HUES.length];

export default function Avatar({ name = "?", size = 36 }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.4, "--hue": hueFor(name) }}
      aria-hidden="true"
    >
      {initials || "?"}
    </span>
  );
}
