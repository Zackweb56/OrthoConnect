import { Alert } from "@/components/ui/alert";

export function PatientInfoAlert({ children, className }) {
  return (
    <Alert variant="info" className={className}>
      {children}
    </Alert>
  );
}
