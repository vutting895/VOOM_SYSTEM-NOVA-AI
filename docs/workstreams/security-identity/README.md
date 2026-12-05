# Security & Identity Workstream

**Governance owner:** VOOM System + NOVA Command Center  
**Shared Auth/RBAC and Service Registry owner:** WS-06 Shared Services  
**Execution scope:** Security and identity controls within each owning repository.

## Responsibilities
- NOVA defines ecosystem identity/security governance standards and owns Supabase human identity integration/session verification.
- WS-06 Shared Services owns shared Auth/RBAC, tenant/BU membership, roles, permissions/capabilities, grants, authorization decisions/revocation semantics, and the canonical Service Registry.
- Maintain least-privilege, tenant isolation, session validation and audit requirements.
- Define secrets-handling and credential non-disclosure rules.
- Review service-to-service trust, API token forwarding and origin allowlists.
- Coordinate threat modeling and security evidence across repositories.

## Boundaries
- Does not make NOVA the authoritative tenant/BU membership or RBAC grant store.
- Does not create a competing Gateway, Auth/RBAC service, database or Service Registry.
- Does not own every repository's source implementation.
- Does not change production secrets, permissions, identity providers or access policies without a separate approved work order.
- Trading execution remains disabled; security approval alone does not authorize broker writes.

## Required evidence
Threat model, affected repository and SHA, permission matrix, negative tests, tenant-isolation evidence, audit evidence, unresolved risks and rollback.

## Canonical ownership contract — WO-2026-12-05-002

See [VOOM Identity Governance Ownership Contract v1.0](https://github.com/vutting895/voom-shared-contracts/blob/main/architecture/VOOM-IDENTITY-GOVERNANCE-OWNERSHIP-CONTRACT-v1.0.md). NOVA owns Governance, Identity Integration and Gateway. WS-06 owns shared Auth/RBAC and Service Registry. No live Auth/RBAC implementation or WS-06 repository location is asserted by this documentation.
