/** Announces an error message, or renders nothing without one. */
export function ErrorAlert({ message }: Readonly<{ message: string | null }>) {
  if (!message) return null;
  return (
    <p className="error" role="alert">
      {message}
    </p>
  );
}
