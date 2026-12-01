import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/sessions")({
  head: () => ({
    meta: [
      { title: "Sessions — InterviewCopilot admin" },
      { name: "description", content: "Protected sessions business administration for InterviewCopilot." },
      { property: "og:title", content: "Sessions — InterviewCopilot admin" },
      { property: "og:description", content: "Protected sessions business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="sessions" />,
});
