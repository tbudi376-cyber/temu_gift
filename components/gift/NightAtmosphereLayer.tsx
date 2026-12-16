"use client";

export interface NightAtmosphereLayerProps {
  active: boolean;
  releaseLanterns?: boolean;
  shouldReduceMotion?: boolean;
}

const STARS = [
  { left: "8%", top: "11%", size: 2, delay: "0s" },
  { left: "16%", top: "24%", size: 3, delay: "0.7s" },
  { left: "24%", top: "9%", size: 2, delay: "1.4s" },
  { left: "34%", top: "18%", size: 2.5, delay: "0.3s" },
  { left: "46%", top: "7%", size: 2, delay: "2.1s" },
  { left: "58%", top: "15%", size: 3, delay: "1.1s" },
  { left: "68%", top: "8%", size: 2, delay: "0.5s" },
  { left: "79%", top: "21%", size: 2.5, delay: "1.8s" },
  { left: "89%", top: "12%", size: 2, delay: "0.9s" },
  { left: "12%", top: "42%", size: 2, delay: "1.6s" },
  { left: "28%", top: "53%", size: 2.5, delay: "0.4s" },
  { left: "73%", top: "46%", size: 2, delay: "1.3s" },
  { left: "86%", top: "39%", size: 3, delay: "2.4s" },
  { left: "92%", top: "62%", size: 2, delay: "0.8s" },
  { left: "6%", top: "68%", size: 2.5, delay: "1.9s" },
  { left: "41%", top: "35%", size: 2, delay: "2.2s" },
  { left: "62%", top: "31%", size: 2, delay: "0.6s" },
  { left: "52%", top: "64%", size: 2.5, delay: "1.5s" },
] as const;

const FIREFLIES = [
  { left: "14%", top: "66%", delay: "0s" },
  { left: "30%", top: "78%", delay: "1.3s" },
  { left: "54%", top: "72%", delay: "2.4s" },
  { left: "76%", top: "64%", delay: "0.8s" },
  { left: "84%", top: "82%", delay: "1.9s" },
  { left: "22%", top: "34%", delay: "2.8s" },
] as const;

const LANTERNS = [
  { left: "12%", delay: "0s", scale: 0.9, drift: "16px" },
  { left: "28%", delay: "2.6s", scale: 0.78, drift: "-18px" },
  { left: "48%", delay: "1.2s", scale: 1.0, drift: "12px" },
  { left: "67%", delay: "4.1s", scale: 0.85, drift: "-14px" },
  { left: "83%", delay: "0.7s", scale: 0.92, drift: "18px" },
] as const;

/**
 * Lapisan atmosfer langit malam hangat untuk fase klimaks `anniversary`.
 * Menampilkan gradasi malam, bintang, kunang-kunang, dan lentera melayang
 * tanpa menghalangi pointer maupun animasi saat `prefers-reduced-motion` aktif.
 */
export function NightAtmosphereLayer({
  active,
  releaseLanterns = false,
  shouldReduceMotion = false,
}: NightAtmosphereLayerProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        "pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-[1200ms] ease-out motion-reduce:transition-none",
        active ? "opacity-100" : "opacity-0",
      ].join(" ")}
      style={{
        background:
          "linear-gradient(180deg, #101122 0%, #191731 52%, #241C34 100%)",
      }}
    >
      {/* Cahaya bulan lembut */}
      <div
        className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(245, 217, 147, 0.55) 0%, transparent 70%)",
        }}
      />

      {/* Bintang */}
      {STARS.map((star, idx) => (
        <span
          key={`star-${idx}`}
          className={
            shouldReduceMotion
              ? "absolute rounded-full bg-[#FFF5E4]/80"
              : "animate-gift-twinkle absolute rounded-full bg-[#FFF5E4]"
          }
          style={{
            left: star.left,
            top: star.top,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animationDelay: star.delay,
          }}
        />
      ))}

      {/* Kunang-kunang (nonaktif saat reduced-motion) */}
      {active && !shouldReduceMotion
        ? FIREFLIES.map((fly, idx) => (
            <span
              key={`firefly-${idx}`}
              className="animate-gift-firefly absolute h-2 w-2 rounded-full bg-[#F5D993] blur-[1px]"
              style={{
                left: fly.left,
                top: fly.top,
                animationDelay: fly.delay,
              }}
            />
          ))
        : null}

      {/* Lentera langit melayang saat klimaks */}
      {active && releaseLanterns && !shouldReduceMotion
        ? LANTERNS.map((lantern, idx) => (
            <div
              key={`lantern-${idx}`}
              className="animate-gift-lantern-rise absolute bottom-0"
              style={
                {
                  left: lantern.left,
                  animationDelay: lantern.delay,
                  "--lantern-drift": lantern.drift,
                } as React.CSSProperties
              }
            >
              <svg
                width={Math.round(28 * lantern.scale)}
                height={Math.round(38 * lantern.scale)}
                viewBox="0 0 28 38"
                fill="none"
              >
                <defs>
                  <radialGradient id={`lanternGlow-${idx}`} cx="50%" cy="60%" r="55%">
                    <stop offset="0%" stopColor="#FFF4D2" />
                    <stop offset="65%" stopColor="#F5A962" />
                    <stop offset="100%" stopColor="#C96A5B" />
                  </radialGradient>
                </defs>
                <path
                  d="M6 6 C6 2, 22 2, 22 6 L25 24 C25 29, 20 32, 14 32 C8 32, 3 29, 3 24 Z"
                  fill={`url(#lanternGlow-${idx})`}
                />
                <ellipse cx="14" cy="31" rx="5" ry="2" fill="#FDE6A8" opacity="0.85" />
              </svg>
            </div>
          ))
        : null}
    </div>
  );
}
