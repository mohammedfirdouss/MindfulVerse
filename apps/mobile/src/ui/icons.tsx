// Tab icons, drawn on a 24-unit grid with the same line weight as the adire
// band so the bar reads as part of the cloth. `focused` fills the motif.
import Svg, { Circle, Path } from "react-native-svg";

interface IconProps {
  color: string;
  focused: boolean;
  size?: number;
}

const STROKE = 1.6;

/** Home: the adire diamond, today's verse at its centre. */
export function HomeIcon({ color, focused, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2.5 L21.5 12 L12 21.5 L2.5 12Z"
        fill="none"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path
        d="M12 8.2 L15.8 12 L12 15.8 L8.2 12Z"
        fill={focused ? color : "none"}
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Read: an open mushaf. */
export function ReadIcon({ color, focused, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M2.8 5.6 C6 4.6 9.2 5 12 6.8 C14.8 5 18 4.6 21.2 5.6 V18.6 C18 17.6 14.8 18 12 19.8 C9.2 18 6 17.6 2.8 18.6Z"
        fill={focused ? color : "none"}
        fillOpacity={focused ? 0.18 : 0}
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path d="M12 6.8 V19.8" stroke={color} strokeWidth={STROKE} />
    </Svg>
  );
}

/** Journal: a reed pen over its line. */
export function JournalIcon({ color, focused, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M6 17.2 L7 13.4 L15.9 4.5 A1.9 1.9 0 0 1 18.6 7.2 L9.7 16.1Z"
        fill={focused ? color : "none"}
        fillOpacity={focused ? 0.18 : 0}
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path
        d="M3.5 20.5 H20.5"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Account: a person. */
export function AccountIcon({ color, focused, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle
        cx={12}
        cy={8.4}
        r={3.6}
        fill={focused ? color : "none"}
        fillOpacity={focused ? 0.18 : 0}
        stroke={color}
        strokeWidth={STROKE}
      />
      <Path
        d="M4.8 20.2 C5.8 15.6 18.2 15.6 19.2 20.2"
        fill="none"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Tadabbur: ripples spreading from a still point. */
export function TadabburIcon({
  color,
  focused = false,
  size = 24,
}: {
  color: string;
  focused?: boolean;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 9.6 L14.4 12 L12 14.4 L9.6 12Z" fill={color} />
      <Circle
        cx={12}
        cy={12}
        r={5.6}
        fill={focused ? color : "none"}
        fillOpacity={focused ? 0.18 : 0}
        stroke={color}
        strokeWidth={STROKE}
      />
      <Circle
        cx={12}
        cy={12}
        r={9.4}
        fill="none"
        stroke={color}
        strokeWidth={STROKE}
        strokeDasharray="2.2 2.6"
      />
    </Svg>
  );
}

/** A chevron for rows that open somewhere. */
export function ChevronIcon({
  color,
  size = 18,
}: {
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M9 5 L16 12 L9 19"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** A line icon on the same 24-unit grid as web's SettingIcons. */
function LineIcon({
  color,
  size = 22,
  paths,
}: {
  color: string;
  size?: number;
  paths: string[];
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {paths.map((d) => (
        <Path
          key={d}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

interface LineIconProps {
  color: string;
  size?: number;
}

export const BellIcon = (p: LineIconProps) => (
  <LineIcon
    {...p}
    paths={[
      "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.6H4.4Z",
      "M10.2 20.6h3.6",
      "M12 2.6v2.2",
    ]}
  />
);

export const SunIcon = (p: LineIconProps) => (
  <LineIcon
    {...p}
    paths={[
      "M12 7.6 16.4 12 12 16.4 7.6 12Z",
      "M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M18.6 5.4l-1.4 1.4M6.8 17.2l-1.4 1.4",
    ]}
  />
);

export const MoonIcon = (p: LineIconProps) => (
  <LineIcon
    {...p}
    paths={["M19.6 14.4A8.2 8.2 0 0 1 9.6 4.4a8.2 8.2 0 1 0 10 10Z"]}
  />
);

export const ExportIcon = (p: LineIconProps) => (
  <LineIcon
    {...p}
    paths={["M12 3.4v11M7.8 10.4 12 14.6l4.2-4.2", "M4 16.6v3.8h16v-3.8"]}
  />
);

export const MailIcon = (p: LineIconProps) => (
  <LineIcon {...p} paths={["M3 5.6h18v12.8H3Z", "m3.4 6 8.6 7 8.6-7"]} />
);

export const ShieldIcon = (p: LineIconProps) => (
  <LineIcon
    {...p}
    paths={[
      "M12 2.8 19.6 6v5.4c0 4.6-3 8-7.6 9.8-4.6-1.8-7.6-5.2-7.6-9.8V6Z",
      "m8.8 11.8 2.3 2.3 4.2-4.4",
    ]}
  />
);

export const HeartIcon = (p: LineIconProps) => (
  <LineIcon
    {...p}
    paths={[
      "M12 20.2S3.6 15.2 3.6 9.5c0-2.8 2.2-4.7 4.5-4.7 1.6 0 3 .9 3.9 2.2.9-1.3 2.3-2.2 3.9-2.2 2.3 0 4.5 1.9 4.5 4.7 0 5.7-8.4 10.7-8.4 10.7Z",
    ]}
  />
);
