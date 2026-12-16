"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { getCurrentUser, listAdminUsers, listAuditLogs, updateAdminUser } from "@/lib/api";

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [busyUserId, setBusyUserId] = useState("");

  async function loadAdminData() {
    const [allUsers, logs] = await Promise.all([listAdminUsers(), listAuditLogs()]);
    setUsers(allUsers || []);
    setAuditLogs(logs || []);
  }

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(async (currentUser) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        if (currentUser.role !== "admin") {
          setForbidden(true);
          setLoading(false);
          return;
        }
        await loadAdminData();
        if (active) {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          router.replace("/login");
        } else if (err.status === 403) {
          setForbidden(true);
          setLoading(false);
        } else {
          setError(err.message || "Failed to load admin console.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function handleToggleActive(targetUser) {
    setError("");
    setBusyUserId(targetUser.id);
    try {
      await updateAdminUser(targetUser.id, { is_active: !targetUser.is_active });
      await loadAdminData();
    } catch (err) {
      setError(err.message || "Unable to update account status.");
    } finally {
      setBusyUserId("");
    }
  }

  if (loading || (!user && !forbidden && !error)) {
    return (
      <AppShell>
        <div className="card">Loading admin console...</div>
      </AppShell>
    );
  }

  if (forbidden) {
    return (
      <AppShell user={user} onLoggedOut={() => setUser(null)}>
        <div className="card" style={{ maxWidth: "560px", margin: "0 auto" }}>
          <h1 style={{ fontSize: "24px", marginBottom: "8px" }}>403 — Access Denied</h1>
          <p style={{ color: "var(--text-muted)", marginBottom: "18px" }}>
            Administrator privileges are required to view user accounts and audit logs.
          </p>
          <Link href="/dashboard" className="btn btn-primary">
            Return to Dashboard
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <div className="page-header">
        <div>
          <h1>Users &amp; Security Audit Trail</h1>
          <p>Administrator access control and immutable authentication logs.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: "24px" }}>
        <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>Registered Accounts</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => (
                <tr key={item.id}>
                  <td>{item.full_name}</td>
                  <td>{item.email}</td>
                  <td>
                    <span className={`badge badge-${item.role}`}>{item.role}</span>
                  </td>
                  <td>
                    <span className={`badge ${item.is_active ? "badge-active" : "badge-inactive"}`}>
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyUserId === item.id || item.id === user?.id}
                      onClick={() => handleToggleActive(item)}
                    >
                      {busyUserId === item.id
                        ? "Updating..."
                        : item.is_active
                          ? "Deactivate"
                          : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>Recent Security Audit Logs</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Details</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.created_at).toLocaleString()}</td>
                  <td>
                    <code>{log.action}</code>
                  </td>
                  <td>{log.details || "—"}</td>
                  <td>{log.ip_address || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
