"""Role catalogue (ROL-01): synthetic reference seed.

UNVERIFIED PLACEHOLDER: the official six-role list was not available when this was built.
These are generic names, not company facts. Domain-restricted questions are Phase 2.
"""

from __future__ import annotations

CUSTOM_ROLE_ID = "custom"

ROLES: tuple[dict[str, str], ...] = (
    {
        "id": "software_engineer",
        "label": "Software Engineer",
        "description": "Building and maintaining software systems.",
    },
    {
        "id": "data_analyst",
        "label": "Data Analyst",
        "description": "Turning data into insight and decisions.",
    },
    {
        "id": "product_manager",
        "label": "Product Manager",
        "description": "Shaping what gets built and why.",
    },
    {
        "id": "marketing_specialist",
        "label": "Marketing Specialist",
        "description": "Reaching and understanding an audience.",
    },
    {
        "id": "customer_support",
        "label": "Customer Support Specialist",
        "description": "Helping customers solve problems.",
    },
    {
        "id": "business_analyst",
        "label": "Business Analyst",
        "description": "Connecting business needs to solutions.",
    },
)
ROLE_IDS: tuple[str, ...] = tuple(r["id"] for r in ROLES)
