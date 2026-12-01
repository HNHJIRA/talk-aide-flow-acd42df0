import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/plans")({
  head: () => ({
    meta: [
      { title: "Plans — InterviewCopilot admin" },
      { name: "description", content: "Protected plans business administration for InterviewCopilot." },
      { property: "og:title", content: "Plans — InterviewCopilot admin" },
      { property: "og:description", content: "Protected plans business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="plans" />,
});
