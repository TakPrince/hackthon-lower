import type { Classification } from "../../src/lib/types";

export interface CorpusCase {
  label: string;
  request: string;
  status: "success" | "insufficient_information";
  /** Omitted when the engine cannot name the project, as with a too-short request. */
  title?: string;
  /** Requirement title to the classification the engine must assign. */
  requirements: Record<string, Classification>;
  ambiguities: string[];
}

/**
 * Ten real-world-shaped requests, from one line to a full brief, used to show
 * how the analyzer behaves and that every quote it reports exists in the input.
 * Expectations record current behaviour; known gaps are listed in
 * docs/round2-corpus.md instead of being asserted here.
 */
export const CORPUS: CorpusCase[] = [
  {
    label: "one-line vague",
    request: "Build a modern website quickly.",
    status: "success",
    title: "Website",
    requirements: {
      Website: "Confirmed",
      Deadline: "Unclear",
      Pages: "Missing",
      Features: "Missing",
      "Modern design": "Unclear",
    },
    ambiguities: ["modern"],
  },
  {
    label: "detailed and dated",
    request:
      "Build a 5-page portfolio website using Next.js and Tailwind CSS. Include Home, About, Projects, Blog and Contact pages. Complete it by 20 December 2026.",
    status: "success",
    title: "Portfolio Website",
    requirements: {
      Deadline: "Confirmed",
      "5-page site": "Confirmed",
      "Technology stack": "Confirmed",
    },
    ambiguities: [],
  },
  {
    label: "self-contradicting scope",
    request:
      "Build a simple e-commerce site with no shopping cart, but customers must be able to buy products with a cart by Friday.",
    status: "success",
    title: "E-Commerce Website",
    requirements: {
      Deadline: "Confirmed",
      "Simple design": "Unclear",
    },
    ambiguities: ["simple"],
  },
  {
    label: "too short to analyze",
    request: "Make it better.",
    status: "insufficient_information",
    requirements: {},
    ambiguities: [],
  },
  {
    label: "commerce with a provider gap",
    request:
      "Create an e-commerce website with product search, user login and payment integration. The design should be simple.",
    status: "success",
    title: "E-Commerce Website",
    requirements: {
      "Product search": "Confirmed",
      "User login": "Confirmed",
      "Payment integration": "Confirmed",
      "Payment provider": "Missing",
      "Simple design": "Unclear",
    },
    ambiguities: ["simple"],
  },
  {
    label: "deadline only",
    request: "Redesign our site by 15 January 2027.",
    status: "success",
    title: "Website",
    requirements: {
      Deadline: "Confirmed",
      Pages: "Missing",
    },
    ambiguities: [],
  },
  {
    label: "mobile booking app",
    request:
      "Build a mobile app for booking gym classes with login, notifications and Stripe payments. Launch in 6 weeks.",
    status: "success",
    title: "Mobile App",
    requirements: {
      Deadline: "Confirmed",
      "User login": "Confirmed",
      "Payment integration": "Confirmed",
      Notifications: "Confirmed",
      Booking: "Confirmed",
      "Payment provider": "Confirmed",
    },
    ambiguities: [],
  },
  {
    label: "dashboard with stack",
    request:
      "Build an admin dashboard with user management, role permissions and CSV export using React and Node.",
    status: "success",
    title: "Dashboard",
    requirements: {
      "Admin dashboard": "Confirmed",
      "User management": "Confirmed",
      "Role permissions": "Confirmed",
      "Data export": "Confirmed",
      "Technology stack": "Confirmed",
    },
    ambiguities: [],
  },
  {
    label: "missing ownership",
    request:
      "We need a new website and someone to manage the content. Budget is flexible.",
    status: "success",
    title: "Website",
    requirements: {
      Pages: "Missing",
      Features: "Missing",
    },
    ambiguities: [],
  },
  {
    label: "multi-deliverable with urgency",
    request:
      "We need a landing page, a blog, and a customer portal. Use WordPress. Modern design. ASAP. Also add analytics and a contact form.",
    status: "success",
    title: "Landing Page",
    requirements: {
      Deadline: "Unclear",
      Pages: "Confirmed",
      Analytics: "Confirmed",
      "Contact form": "Confirmed",
      "Technology stack": "Confirmed",
      "Modern design": "Unclear",
    },
    ambiguities: ["modern"],
  },
];
