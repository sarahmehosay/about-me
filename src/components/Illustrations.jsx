// Cartoon portrait of the developer for the home section. The picture is public/avatar.webp (background removed),
// shown on a round purple backdrop from the site's colour palette, with a map pin and a few "points" for GIS.
// The backdrop and decorations follow the light/dark theme through CSS variables.
export function HeroAvatar() {
  return (
    <div className="avatar">
      <div className="avatar-disc">
        <img
          src={`${import.meta.env.BASE_URL}avatar.webp`}
          width="900" height="900"
          alt="Cartoon portrait of Sarah: a smiling woman with shoulder-length dark hair, small gold earrings and a camel blazer"
        />
      </div>
      <svg className="avatar-deco" viewBox="0 0 480 480" aria-hidden="true">
        <g fill="var(--accent)">
          <g transform="translate(-44 -6)">
            <path d="M70 130c0-17 14-30 30-30s30 13 30 30c0 22-30 50-30 50s-30-28-30-50z" opacity="0.9" />
            <circle cx="100" cy="130" r="10" fill="var(--surface)" />
          </g>
          {[[400, 100, 7], [428, 130, 5], [384, 140, 4], [418, 176, 6], [448, 100, 4], [406, 212, 4], [436, 244, 5]].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity="0.55" />
          ))}
        </g>
      </svg>
    </div>
  )
}
