// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { AuthProvider } from "@/components/auth/AuthProvider";

const mockGetSession = vi.fn();
const mockSignOut = vi.fn();
const mockUnsubscribe = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: {
      getSession: () => mockGetSession(),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: mockUnsubscribe } },
      }),
    },
  }),
}));

vi.mock("@/actions/auth", () => ({
  signOutAction: () => mockSignOut(),
}));

vi.mock("@/components/pwa/SignOutButton", () => ({
  clearPwaRuntimeCaches: vi.fn().mockResolvedValue(undefined),
}));

describe("AccountMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ data: { session: null } });
  });

  it("opens dropdown showing Sign In and Register for guests and closes on Escape", async () => {
    render(
      <AuthProvider>
        <AccountMenu />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /open account menu/i }));

    expect(
      await screen.findByRole("menu", { name: /account menu/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /sign in/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /register/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: /open jobs/i })
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() => {
      expect(
        screen.queryByRole("menu", { name: /account menu/i })
      ).not.toBeInTheDocument();
    });
  });

  it("shows initials, Profile, My Applications, and Sign Out for authenticated candidates", async () => {
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: "u-1",
            email: "priya@example.com",
            user_metadata: { full_name: "Priya Nair" },
          },
        },
      },
    });

    render(
      <AuthProvider>
        <AccountMenu />
      </AuthProvider>
    );

    expect(await screen.findByText("PN")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /open account menu/i }));

    expect(await screen.findByText("Priya Nair")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /profile/i })).toHaveAttribute(
      "href",
      "/account"
    );
    expect(
      screen.getByRole("menuitem", { name: /my applications/i })
    ).toHaveAttribute("href", "/my-applications");

    fireEvent.click(screen.getByRole("menuitem", { name: /sign out/i }));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });
});
