import Svg, { Path } from 'react-native-svg';

interface SpeakerIconProps {
  size?: number;
  color?: string;
}

/** Векторная иконка динамика (громкость) для кнопки озвучки. */
export function SpeakerIcon({ size = 44, color = '#FFFFFF' }: SpeakerIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3.5 9v6h4l5 4.5V4.5L7.5 9h-4z" fill={color} />
      <Path
        d="M16 8.5a5 5 0 0 1 0 7"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M18.8 6a8.6 8.6 0 0 1 0 12"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}
