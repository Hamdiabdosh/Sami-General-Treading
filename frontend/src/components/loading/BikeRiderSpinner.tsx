import React from "react";
import "./BikeRiderSpinner.css";

export interface BikeRiderSpinnerProps {
  size?: "small" | "medium" | "large";
  colorScheme?: "light" | "dark" | "auto";
  speed?: "slow" | "normal" | "fast";
  showBackground?: boolean;
  className?: string;
}

const sizeMap = {
  small: "w-12 h-12",
  medium: "w-20 h-20",
  large: "w-28 h-28",
};

const speedMap = {
  slow: "bike-rider-spinner--speed-slow",
  normal: "bike-rider-spinner--speed-normal",
  fast: "bike-rider-spinner--speed-fast",
};

const BikeRiderSpinner: React.FC<BikeRiderSpinnerProps> = ({
  size = "medium",
  colorScheme = "auto",
  speed = "normal",
  showBackground = true,
  className = "",
}) => {
  const sizeClass = sizeMap[size];
  const speedClass = speedMap[speed];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className={[
        "bike-rider-spinner",
        sizeClass,
        speedClass,
        showBackground && "bike-rider-spinner--with-bg",
        colorScheme !== "auto" && `bike-rider-spinner--${colorScheme}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {showBackground && (
        <div
          className="bike-rider-spinner__background"
          aria-hidden="true"
        />
      )}
      <div className="bike-rider-spinner__bike" aria-hidden="true">
        <svg
          viewBox="0 0 120 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="bike-rider-spinner__svg"
        >
          {/* Back wheel */}
          <g className="bike-rider-spinner__wheel bike-rider-spinner__wheel--back">
            <circle cx="30" cy="55" r="18" stroke="currentColor" strokeWidth="3" fill="none" />
            {[...Array(8)].map((_, i) => (
              <line
                key={i}
                x1="30"
                y1="55"
                x2={30 + 16 * Math.cos((i * Math.PI) / 4)}
                y2={55 + 16 * Math.sin((i * Math.PI) / 4)}
                stroke="currentColor"
                strokeWidth="2"
              />
            ))}
          </g>
          {/* Front wheel */}
          <g className="bike-rider-spinner__wheel bike-rider-spinner__wheel--front">
            <circle cx="90" cy="55" r="18" stroke="currentColor" strokeWidth="3" fill="none" />
            {[...Array(8)].map((_, i) => (
              <line
                key={i}
                x1="90"
                y1="55"
                x2={90 + 16 * Math.cos((i * Math.PI) / 4)}
                y2={55 + 16 * Math.sin((i * Math.PI) / 4)}
                stroke="currentColor"
                strokeWidth="2"
              />
            ))}
          </g>
          {/* Bike frame */}
          <path
            d="M30 55 L50 40 L70 40 L90 55 M50 40 L55 25 L65 25 L70 40"
            stroke="currentColor"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
          {/* Rider silhouette - head */}
          <circle cx="60" cy="18" r="6" fill="currentColor" />
          {/* Body */}
          <path
            d="M60 24 L58 45 L62 45 Z"
            fill="currentColor"
          />
          {/* Arms on handlebar */}
          <path
            d="M55 28 L48 38 M65 28 L72 38"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Legs on pedals */}
          <path
            d="M58 45 L52 58 M62 45 L68 58"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Scarf - flowing element */}
          <path
            d="M62 22 Q70 30 68 45"
            stroke="currentColor"
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
            className="bike-rider-spinner__scarf"
          />
        </svg>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
};

export default BikeRiderSpinner;
