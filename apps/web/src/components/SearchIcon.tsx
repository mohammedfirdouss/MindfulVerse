import { Icon } from "./Adire";

export default function SearchIcon({ size = 22 }: { size?: number }) {
  return (
    <Icon size={size}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.4 15.4 20.5 20.5" />
    </Icon>
  );
}
