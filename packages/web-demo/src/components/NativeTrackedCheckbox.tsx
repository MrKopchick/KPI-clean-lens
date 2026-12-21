import { useEffect, useRef } from 'react';

interface NativeTrackedCheckboxProps {
  id: string;
  name?: string;
  defaultChecked?: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  ariaLabel?: string;
}

/**
 * Uncontrolled checkbox preserving real HTML `defaultChecked` semantics while
 * mirroring both user interactions and programmatic DOM `input`/`change` events
 * dispatched by `@cleanlens/core` neutralization and rollback.
 */
export function NativeTrackedCheckbox({
  id,
  name,
  defaultChecked = true,
  onCheckedChange,
  className,
  ariaLabel,
}: NativeTrackedCheckboxProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const callbackRef = useRef(onCheckedChange);
  callbackRef.current = onCheckedChange;

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;

    // Ensure the HTML attribute is present for heuristics checking attribute or DOM property.
    if (defaultChecked) {
      el.defaultChecked = true;
    }

    const handleNativeSync = (): void => {
      callbackRef.current(el.checked);
    };

    el.addEventListener('change', handleNativeSync);
    el.addEventListener('input', handleNativeSync);

    return () => {
      el.removeEventListener('change', handleNativeSync);
      el.removeEventListener('input', handleNativeSync);
    };
  }, [defaultChecked]);

  return (
    <input
      ref={inputRef}
      id={id}
      name={name}
      type="checkbox"
      defaultChecked={defaultChecked}
      aria-label={ariaLabel}
      onChange={(event) => callbackRef.current(event.currentTarget.checked)}
      className={className}
    />
  );
}
