import { Action, ActionPanel, Alert, confirmAlert, Icon, Keyboard, List, showToast, Toast } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { AliasForm } from "./alias-form";
import { Alias, deleteAlias, getDomain, listAliases } from "./api";

export default function Command() {
  const domain = getDomain();
  const {
    data: aliases,
    isLoading,
    revalidate,
    mutate,
  } = useCachedPromise(listAliases, [domain], {
    failureToastOptions: { title: "Failed to load aliases" },
  });

  async function handleDelete(alias: Alias) {
    const confirmed = await confirmAlert({
      title: `Delete ${alias.address}?`,
      message: "Mail sent to this alias will no longer be delivered.",
      primaryAction: { title: "Delete", style: Alert.ActionStyle.Destructive },
    });
    if (!confirmed) return;

    const toast = await showToast({ style: Toast.Style.Animated, title: "Deleting alias…" });
    try {
      await mutate(deleteAlias(domain, alias.local_part), {
        optimisticUpdate: (current) => current?.filter((a) => a.address !== alias.address),
      });
      toast.style = Toast.Style.Success;
      toast.title = "Alias deleted";
      toast.message = alias.address;
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = "Failed to delete alias";
      toast.message = error instanceof Error ? error.message : String(error);
    }
  }

  const createAction = (
    <Action.Push
      title="Create Alias"
      icon={Icon.Plus}
      shortcut={Keyboard.Shortcut.Common.New}
      target={<AliasForm onSaved={() => revalidate()} />}
    />
  );

  return (
    <List isLoading={isLoading} searchBarPlaceholder={`Search aliases on ${domain}`}>
      <List.EmptyView
        title={isLoading ? "Loading aliases…" : "No aliases"}
        description={`Press ⌘N to create an alias on ${domain}`}
        actions={<ActionPanel>{createAction}</ActionPanel>}
      />
      {aliases?.map((alias) => (
        <List.Item
          key={alias.address}
          icon={Icon.Envelope}
          title={alias.address}
          keywords={[alias.local_part, ...alias.destinations]}
          accessories={[
            ...(alias.is_internal ? [{ tag: "internal", tooltip: "Only accepts mail from this domain" }] : []),
            ...(alias.expires_on ? [{ date: new Date(alias.expires_on), tooltip: "Expires" }] : []),
            { text: `→ ${alias.destinations.join(", ")}`, tooltip: alias.destinations.join("\n") },
          ]}
          actions={
            <ActionPanel>
              <Action.CopyToClipboard title="Copy Address" content={alias.address} />
              <Action.Paste title="Paste Address" content={alias.address} />
              <Action.Push
                title="Edit Destinations"
                icon={Icon.Pencil}
                shortcut={Keyboard.Shortcut.Common.Edit}
                target={<AliasForm alias={alias} onSaved={() => revalidate()} />}
              />
              {createAction}
              <Action
                title="Delete Alias"
                icon={Icon.Trash}
                style={Action.Style.Destructive}
                shortcut={Keyboard.Shortcut.Common.Remove}
                onAction={() => handleDelete(alias)}
              />
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                shortcut={Keyboard.Shortcut.Common.Refresh}
                onAction={revalidate}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
