import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/subscriptions")({
  head: () => ({
    meta: [
      { title: "Subscriptions — InterviewCopilot admin" },
      { name: "description", content: "Protected subscriptions business administration for InterviewCopilot." },
      { property: "og:title", content: "Subscriptions — InterviewCopilot admin" },
      { property: "og:description", content: "Protected subscriptions business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="subscriptions" />,
});
