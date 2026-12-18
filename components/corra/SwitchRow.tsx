import type { ReactElement } from 'react';
import { Switch } from 'react-native';
import { ListRow } from '@/components/ListRow';
import { useTheme } from '@/hooks/useTheme';

interface SwitchRowProps {
  title: string;
  subtitle?: string;
  value: boolean;
  divider?: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}

export function SwitchRow({ title, subtitle, value, divider = false, disabled = false, onChange }: SwitchRowProps): ReactElement {
  const { colors } = useTheme();
  return (
    <ListRow
      title={title}
      {...(subtitle ? { subtitle } : {})}
      divider={divider}
      trailing={
        <Switch
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: colors.primary, false: colors.track }}
          thumbColor={colors.white}
          accessibilityLabel={title}
        />
      }
    />
  );
}
