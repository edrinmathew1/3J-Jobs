// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationMenu } from "@/components/notifications/NotificationMenu";

const mockRows = [
  {
    id: "notif-1",
    type: "status_changed",
    title: "Shortlisted",
    message: "Great news — you have been shortlisted for Senior Engineer.",
    href: "/my-applications",
    is_read: false,
    created_at: "2026-12-29T10:00:00.000Z",
  },
  {
    id: "notif-2",
    type: "application_removed",
    title: "Application Removed",
    message:
      "Your application for Cloud Engineer has been removed, for any queries please contact us at careers@3jinfotechsolutions.com.",
    href: "/contact",
    is_read: true,
    created_at: "2026-12-29T09:00:00.000Z",
  },
];

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => ({
    isSignedIn: true,
    user: { id: "user-1", email: "candidate@example.com" },
  }),
}));

const mockUpdateEq = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async () => ({ data: mockRows, error: null }),
          }),
        }),
      }),
      update: () => ({
        eq: () => ({
          eq: mockUpdateEq,
        }),
      }),
    }),
    channel: () => ({
      on: () => ({
        subscribe: () => ({ unsubscribe: vi.fn() }),
      }),
    }),
  }),
}));

describe("NotificationMenu", () => {
  beforeEach(() => {
    mockUpdateEq.mockClear();
  });

  it("displays unread badge and opens floating menu with status & removed messages", async () => {
    render(<NotificationMenu />);

    const bell = await screen.findByRole("button", {
      name: /notifications \(1 unread\)/i,
    });
    expect(bell).toBeInTheDocument();

    fireEvent.click(bell);

    const dialog = await screen.findByRole("dialog", {
      name: /notifications menu/i,
    });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Shortlisted")).toBeInTheDocument();
    expect(
      screen.getByText(/your application for cloud engineer has been removed/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /mark all read/i }));
    await waitFor(() => {
      expect(mockUpdateEq).toHaveBeenCalled();
    });
  });
});
