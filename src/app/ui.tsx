import React from "./compat/react.ts";
import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "./icons.tsx";
import { isValidHex, normalizeHex } from "../engine/color.ts";
import { getFocusableElements, nextFocusIndex } from "./focus.ts";

export function cx(...values: (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "quiet";

export interface ButtonProps {
  children?: ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: IconName;
  trailingIcon?: IconName;
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
  className?: string;
  full?: boolean;
  type?: "button" | "submit";
}

export function Button({
  children,
  onClick,
  variant = "secondary",
  size = "md",
  icon,
  trailingIcon,
  disabled,
  title,
  ariaLabel,
  className,
  full,
  type = "button"
}: ButtonProps): ReactNode {
  return (
    <button
      type={type}
      className={cx("sf-btn", `sf-btn--${variant}`, `sf-btn--${size}`, full && "sf-btn--full", className)}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
    >
      {icon ? <Icon name={icon} size={size === "sm" ? 15 : 17} /> : null}
      {children ? <span className="sf-btn__label">{children}</span> : null}
      {trailingIcon ? <Icon name={trailingIcon} size={15} /> : null}
    </button>
  );
}

export interface IconButtonProps {
  icon: IconName;
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  size?: number;
}

export function IconButton({
  icon,
  label,
  onClick,
  active,
  disabled,
  className,
  size = 17
}: IconButtonProps): ReactNode {
  return (
    <button
      type="button"
      className={cx("sf-icon-btn", active && "is-active", className)}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface SwitchProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  compact?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled, compact }: SwitchProps): ReactNode {
  return (
    <div className={cx("sf-switch-row", compact && "sf-switch-row--compact")}>
      <div className="sf-switch-row__text">
        <span className="sf-switch-row__label">{label}</span>
        {description ? <span className="sf-switch-row__description">{description}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className={cx("sf-switch", checked && "is-on")}
        onClick={() => onChange(!checked)}
      >
        <span className="sf-switch__knob" />
      </button>
    </div>
  );
}

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
  disabled?: boolean;
  icon?: IconName;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  disabled,
  icon
}: SliderProps): ReactNode {
  const percent = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <div className={cx("sf-field", disabled && "is-disabled")}>
      <div className="sf-field__head">
        <label className="sf-field__label">
          {icon ? <Icon name={icon} size={14} /> : null}
          {label}
        </label>
        <span className="sf-field__value">{format ? format(value) : value}</span>
      </div>
      <input
        className="sf-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        style={{ "--sf-fill": `${percent}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? <p className="sf-field__hint">{hint}</p> : null}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

export interface SegmentedProps<T extends string> {
  label?: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  hint?: string;
  columns?: boolean;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  columns
}: SegmentedProps<T>): ReactNode {
  return (
    <div className="sf-field">
      {label ? <div className="sf-field__head"><span className="sf-field__label">{label}</span></div> : null}
      <div className={cx("sf-segmented", columns && "sf-segmented--grid")} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={cx("sf-segmented__item", value === option.value && "is-active")}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.icon ? <Icon name={option.icon} size={15} /> : null}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
      {hint ? <p className="sf-field__hint">{hint}</p> : null}
    </div>
  );
}

export interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  swatches?: string[];
}

export const ACCENT_SWATCHES = [
  "#1ed760",
  "#3be57a",
  "#00e5ff",
  "#6d5efc",
  "#ff2f8e",
  "#ff9f43",
  "#f15e6c",
  "#e8e8e8"
];

export function ColorField({ label, value, onChange, hint, swatches }: ColorFieldProps): ReactNode {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => setDraft(value), [value]);

  const commit = (next: string) => {
    setDraft(next);
    if (isValidHex(next)) onChange(normalizeHex(next));
  };

  return (
    <div className="sf-field">
      <div className="sf-field__head">
        <span className="sf-field__label">{label}</span>
        <span className="sf-field__value sf-field__value--mono">{value.toUpperCase()}</span>
      </div>
      <div className="sf-color">
        <label className="sf-color__swatch" style={{ background: value }} title={`Pick ${label}`}>
          <input
            type="color"
            value={value}
            aria-label={`${label} colour picker`}
            onChange={(event) => commit(event.target.value)}
          />
        </label>
        <input
          className="sf-input sf-input--hex"
          value={draft}
          spellCheck={false}
          aria-label={`${label} hex value`}
          onChange={(event) => commit(event.target.value)}
          onBlur={() => setDraft(value)}
        />
      </div>
      {(swatches ?? ACCENT_SWATCHES).length ? (
        <div className="sf-swatches">
          {(swatches ?? ACCENT_SWATCHES).map((swatch) => (
            <button
              key={swatch}
              type="button"
              className="sf-swatches__item"
              style={{ background: swatch }}
              title={swatch}
              aria-label={`Use ${swatch}`}
              onClick={() => onChange(swatch)}
            />
          ))}
        </div>
      ) : null}
      {hint ? <p className="sf-field__hint">{hint}</p> : null}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  hint?: string;
}

export function SelectField({ label, value, options, onChange, hint }: SelectFieldProps): ReactNode {
  return (
    <div className="sf-field">
      <div className="sf-field__head">
        <span className="sf-field__label">{label}</span>
      </div>
      <div className="sf-select-wrap">
        <select
          className="sf-select"
          value={value}
          aria-label={label}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={14} className="sf-select-wrap__chevron" />
      </div>
      {hint ? <p className="sf-field__hint">{hint}</p> : null}
    </div>
  );
}

export interface TextFieldProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  mono?: boolean;
  maxLength?: number;
  icon?: IconName;
  onEnter?: () => void;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  mono,
  maxLength,
  icon,
  onEnter
}: TextFieldProps): ReactNode {
  return (
    <div className="sf-field">
      {label ? <div className="sf-field__head"><span className="sf-field__label">{label}</span></div> : null}
      <div className="sf-input-wrap">
        {icon ? <Icon name={icon} size={15} className="sf-input-wrap__icon" /> : null}
        <input
          className={cx("sf-input", mono && "sf-input--mono", icon && "sf-input--with-icon")}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          spellCheck={false}
          aria-label={label ?? placeholder}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && onEnter) {
              event.preventDefault();
              onEnter();
            }
          }}
        />
      </div>
      {hint ? <p className="sf-field__hint">{hint}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout primitives                                                   */
/* ------------------------------------------------------------------ */

export interface SectionProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Section({ title, subtitle, eyebrow, actions, children, className }: SectionProps): ReactNode {
  return (
    <section className={cx("sf-section", className)}>
      <header className="sf-section__head">
        <div>
          {eyebrow ? <span className="sf-eyebrow">{eyebrow}</span> : null}
          <h2 className="sf-section__title">{title}</h2>
          {subtitle ? <p className="sf-section__subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="sf-section__actions">{actions}</div> : null}
      </header>
      <div className="sf-section__body">{children}</div>
    </section>
  );
}

export type BadgeTone = "neutral" | "accent" | "success" | "warn" | "danger" | "new" | "popular" | "experimental";

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }): ReactNode {
  return <span className={cx("sf-badge", `sf-badge--${tone}`)}>{children}</span>;
}

export function Kbd({ children }: { children: ReactNode }): ReactNode {
  return <kbd className="sf-kbd">{children}</kbd>;
}

export function EmptyState({
  icon,
  title,
  children
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
}): ReactNode {
  return (
    <div className="sf-empty">
      <span className="sf-empty__icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {children ? <div className="sf-empty__body">{children}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overlays                                                            */
/* ------------------------------------------------------------------ */

export interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function Modal({ title, subtitle, onClose, children, footer, wide }: ModalProps): ReactNode {
  const dialogRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    const previous =
      typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null);

    // The trigger keeps browser focus when a dialog opens unless the dialog
    // claims it; without this the shortcut runner sees an event target outside
    // the dialog and lets chords reach Spotify behind it.
    dialog?.focus?.();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const items = getFocusableElements(dialog);
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = nextFocusIndex(items.length, current, event.shiftKey);
      event.preventDefault();
      if (next < 0) dialog.focus();
      else items[next]!.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (previous?.isConnected !== false) previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="sf-overlay"
      data-spiceforge-dialog="true"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={cx("sf-modal", wide && "sf-modal--wide")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="sf-modal__head">
          <div>
            <h2 className="sf-modal__title">{title}</h2>
            {subtitle ? <p className="sf-modal__subtitle">{subtitle}</p> : null}
          </div>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </header>
        <div className="sf-modal__body">{children}</div>
        {footer ? <footer className="sf-modal__footer">{footer}</footer> : null}
      </div>
    </div>
  );
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: () => void }): ReactNode {
  const icon: IconName = toast.tone === "success" ? "check" : toast.tone === "error" ? "alert" : "info";
  return (
    <div className={cx("sf-toast", `sf-toast--${toast.tone}`)} role="status" aria-live="polite">
      <span className="sf-toast__icon">
        <Icon name={icon} size={16} />
      </span>
      <span className="sf-toast__message">{toast.message}</span>
      <button type="button" className="sf-toast__close" aria-label="Dismiss" onClick={onDismiss}>
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}
