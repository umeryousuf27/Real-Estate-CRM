import { AlertIcon } from "./icons";

/** The error line under a field: icon plus words, linked by aria-describedby="<id>-err". */
export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="err" id={`${id}-err`}>
      <AlertIcon />
      <span>{message}</span>
    </p>
  ) : null;
}

/** The alert at the top of a form that lists how many fields need fixing. */
export function FormAlert({ message }: { message?: string }) {
  return message ? (
    <div className="alert" role="alert" tabIndex={-1}>
      <AlertIcon size={16} />
      <span>{message}</span>
    </div>
  ) : null;
}
