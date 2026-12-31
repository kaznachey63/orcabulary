import Svg, { Path } from 'react-native-svg';

interface LightbulbIconProps {
  size?: number;
  color?: string;
}

/** Векторная иконка лампочки (подсказка). */
export function LightbulbIcon({ size = 28, color = '#1B1B1F' }: LightbulbIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.2 17.5a6.5 6.5 0 1 1 5.6 0"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9.5 17.5h5M10.2 20.5h3.6M12 3v1.4M5.2 5.4l1 1M18.8 5.4l-1 1M3 11.5h1.4M20.6 11.5H19"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}
