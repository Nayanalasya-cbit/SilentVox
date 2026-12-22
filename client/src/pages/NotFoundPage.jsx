import { EmptyState } from "../components/ui/States";
import useDocumentTitle from "../hooks/useDocumentTitle";

export default function NotFoundPage() {
  useDocumentTitle("Page not found");
  return <EmptyState icon="alert" title="This page doesn't exist" message="Check the address, or head back to the home page." action={{ to: "/", label: "Go to home" }} />;
}
