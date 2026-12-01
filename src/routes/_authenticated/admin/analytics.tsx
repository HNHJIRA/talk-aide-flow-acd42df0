import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — InterviewCopilot admin" },
      { name: "description", content: "Protected analytics business administration for InterviewCopilot." },
      { property: "og:title", content: "Analytics — InterviewCopilot admin" },
      { property: "og:description", content: "Protected analytics business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="analytics" />,
});
