import { useCallback, useEffect, useState } from "react";
import type {
  CreateOrganizationInput,
  OrganizationRole,
  QuelixMyOrganization,
  UpdateOrganizationInput,
  UseOrganizationReturn,
} from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

/**
 * Organizations the signed-in user belongs to, and actions on them.
 * The list loads automatically once the user is signed in; actions that
 * change membership refresh it.
 */
export function useOrganization(): UseOrganizationReturn {
  const { client, auth } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();
  const [organizations, setOrganizations] = useState<QuelixMyOrganization[] | null>(null);

  const refetch = useCallback(
    () =>
      run(async () => {
        const list = (await client.listOrganizations()).data!;
        setOrganizations(list);
        return list;
      }, "Failed to load organizations"),
    [client, run],
  );

  const userId = auth.user?.id;
  useEffect(() => {
    if (!userId) {
      setOrganizations(null);
      return;
    }
    refetch().catch(() => {
      // Surfaced through `error`.
    });
  }, [userId, refetch]);

  const create = useCallback(
    (input: CreateOrganizationInput) =>
      run(async () => {
        const org = (await client.createOrganization(input)).data!;
        await refetch();
        return org;
      }, "Failed to create organization"),
    [client, run, refetch],
  );

  const get = useCallback(
    (orgId: string) =>
      run(async () => (await client.getOrganization(orgId)).data!, "Failed to load organization"),
    [client, run],
  );

  const update = useCallback(
    (orgId: string, input: UpdateOrganizationInput) =>
      run(async () => {
        const org = (await client.updateOrganization(orgId, input)).data!;
        setOrganizations((prev) =>
          prev?.map((o) => (o.id === orgId ? { ...o, ...org } : o)) ?? prev,
        );
        return org;
      }, "Failed to update organization"),
    [client, run],
  );

  const remove = useCallback(
    (orgId: string) =>
      run(async () => {
        await client.deleteOrganization(orgId);
        setOrganizations((prev) => prev?.filter((o) => o.id !== orgId) ?? prev);
      }, "Failed to delete organization"),
    [client, run],
  );

  const listMembers = useCallback(
    (orgId: string) =>
      run(async () => (await client.listOrganizationMembers(orgId)).data!, "Failed to load members"),
    [client, run],
  );

  const invite = useCallback(
    (orgId: string, email: string, role: Exclude<OrganizationRole, "OWNER"> = "MEMBER") =>
      run(
        async () => (await client.inviteOrganizationMember(orgId, email, role)).data!.invite,
        "Failed to send invitation",
      ),
    [client, run],
  );

  const acceptInvite = useCallback(
    (token: string) =>
      run(async () => {
        const org = (await client.acceptOrganizationInvite(token)).data!.organization;
        await refetch();
        return org;
      }, "Failed to accept invitation"),
    [client, run, refetch],
  );

  const removeMember = useCallback(
    (orgId: string, userId: string) =>
      run(async () => {
        await client.removeOrganizationMember(orgId, userId);
      }, "Failed to remove member"),
    [client, run],
  );

  return {
    organizations,
    refetch,
    create,
    get,
    update,
    remove,
    listMembers,
    invite,
    acceptInvite,
    removeMember,
    isLoading,
    error,
  };
}
