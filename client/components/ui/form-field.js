import { cloneElement, isValidElement, useId } from "react";
import { cn } from "@/lib/utils";
import { Label } from "./label";

/**
 * Label + one control + hint/error, wired for accessibility: the control gets an id,
 * aria-invalid when there is an error, and aria-describedby pointing at the message.
 *
 *   <FormField label="Email" error={errors.email?.message}>
 *     <Input type="email" {...register("email")} />
 *   </FormField>
 */
export function FormField({ label, error, hint, required, className, children }) {
  const autoId = useId();
  const id = (isValidElement(children) && children.props.id) || autoId;
  const messageId = `${id}-message`;
  const message = error || hint;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? messageId : undefined,
        "aria-required": required || undefined,
      })
    : children;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <Label htmlFor={id}>
          {label}
          {required && (
            <span className="ml-0.5 text-red-600" aria-hidden>
              *
            </span>
          )}
        </Label>
      )}
      {control}
      {message && (
        <p
          id={messageId}
          className={cn("text-sm", error ? "text-red-600" : "text-muted-foreground")}
        >
          {message}
        </p>
      )}
    </div>
  );
}
