import Svg, { Circle, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

/** Звезда-книга/учёба для вкладки «Изучение». */
export function LearnIcon({ size = 24, color = '#1B1B1F' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5v-12zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5v-12z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Шестерёнка для вкладки «Настройки». */
export function GearIcon({ size = 24, color = '#1B1B1F' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 2.8l1.2 2.2 2.5-.4.6 2.4 2.2 1.2-.9 2.4.9 2.4-2.2 1.2-.6 2.4-2.5-.4L12 21.2l-1.2-2.2-2.5.4-.6-2.4-2.2-1.2.9-2.4-.9-2.4 2.2-1.2.6-2.4 2.5.4L12 2.8z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Силуэт для вкладки «Профиль». */
export function ProfileIcon({ size = 24, color = '#1B1B1F' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={1.8} />
      <Path
        d="M4.5 20c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}
