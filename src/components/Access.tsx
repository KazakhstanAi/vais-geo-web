import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import type { Permission } from "../api/contracts";
import { useSession } from "../api/queries";
import { useT } from "../i18n";

/**
 * UI-level permission gate for private organisation features.
 * It only hides/disables UI; authorisation is enforced by the API (docs/SECURITY.md).
 */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const t = useT();
  const session = useSession();
  if (session.data?.permissions.includes(permission)) return <>{children}</>;
  return (
    <div className="state-box">
      <strong className="row">
        <Lock size={14} aria-hidden /> {t.common.requiresAccess}
      </strong>
    </div>
  );
}
