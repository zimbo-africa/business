type FormFieldErrorProps = {
  message?: string;
};

export default function FormFieldError({
  message,
}: FormFieldErrorProps) {
  if (!message) {
    return null;
  }

  return (
    <p
      role="alert"
      className="mt-1 text-xs text-red-600"
    >
      {message}
    </p>
  );
}