import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/users")({
  head: () => ({
    meta: [
      { title: "Users — InterviewCopilot admin" },
      { name: "description", content: "Protected users business administration for InterviewCopilot." },
      { property: "og:title", content: "Users — InterviewCopilot admin" },
      { property: "og:description", content: "Protected users business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="users" />,
});
