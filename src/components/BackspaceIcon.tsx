import Svg, { Path } from 'react-native-svg';

interface BackspaceIconProps {
  size?: number;
  color?: string;
}

/** Векторная иконка «стереть» (backspace с крестиком). */
export function BackspaceIcon({ size = 28, color = '#1B1B1F' }: BackspaceIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 5h10.5A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6-7 6-7z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 9.5l5 5M17 9.5l-5 5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}
