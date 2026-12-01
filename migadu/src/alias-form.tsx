import { Action, ActionPanel, Clipboard, Form, Icon, showToast, Toast, useNavigation } from "@raycast/api";
import { useForm } from "@raycast/utils";
import {
  Alias,
  createAlias,
  getDefaultDestinations,
  getDomain,
  parseDestinations,
  randomLocalPart,
  updateAlias,
  validateLocalPart,
} from "./api";

interface FormValues {
  localPart: string;
  destinations: string;
  isInternal: boolean;
}

interface Props {
  /** When set, the form edits this alias instead of creating a new one. */
  alias?: Alias;
  onSaved?: (alias: Alias) => void;
}

export function AliasForm({ alias, onSaved }: Props) {
  const { pop } = useNavigation();
  const domain = alias?.domain_name ?? getDomain();
  const isEdit = alias !== undefined;

  const { handleSubmit, itemProps, setValue } = useForm<FormValues>({
    initialValues: {
      localPart: alias?.local_part ?? "",
      destinations: (alias?.destinations ?? getDefaultDestinations()).join(", "),
      isInternal: alias?.is_internal ?? false,
    },
    validation: {
      localPart: (value) => (isEdit ? undefined : validateLocalPart(value ?? "")),
      destinations: (value) => (parseDestinations(value ?? "").length === 0 ? "At least one destination" : undefined),
    },
    async onSubmit(values) {
      const destinations = parseDestinations(values.destinations);
      const toast = await showToast({
        style: Toast.Style.Animated,
        title: isEdit ? "Updating alias…" : "Creating alias…",
      });
      try {
        const saved = isEdit
          ? await updateAlias(domain, alias.local_part, { destinations, isInternal: values.isInternal })
          : await createAlias(domain, { localPart: values.localPart, destinations, isInternal: values.isInternal });

        if (isEdit) {
          toast.style = Toast.Style.Success;
          toast.title = "Alias updated";
          toast.message = saved.address;
        } else {
          await Clipboard.copy(saved.address);
          toast.style = Toast.Style.Success;
          toast.title = "Alias created and copied";
          toast.message = saved.address;
        }
        onSaved?.(saved);
        if (isEdit || onSaved) pop();
        else setValue("localPart", "");
      } catch (error) {
        toast.style = Toast.Style.Failure;
        toast.title = isEdit ? "Failed to update alias" : "Failed to create alias";
        toast.message = error instanceof Error ? error.message : String(error);
      }
    },
  });

  return (
    <Form
      navigationTitle={isEdit ? `Edit ${alias.address}` : "Create Alias"}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title={isEdit ? "Save Alias" : "Create Alias"}
            icon={isEdit ? Icon.Check : Icon.Plus}
            onSubmit={handleSubmit}
          />
          {!isEdit && (
            <Action
              title="Generate Random Alias"
              icon={Icon.Shuffle}
              shortcut={{ modifiers: ["cmd"], key: "g" }}
              onAction={() => setValue("localPart", randomLocalPart())}
            />
          )}
        </ActionPanel>
      }
    >
      {isEdit ? (
        <Form.Description title="Alias" text={alias.address} />
      ) : (
        <Form.TextField
          title="Alias"
          placeholder="newsletter"
          info={`The part before @${domain}. Press ⌘G to generate a random one.`}
          {...itemProps.localPart}
        />
      )}
      {!isEdit && <Form.Description text={`@${domain}`} />}
      <Form.TextField
        title="Destinations"
        placeholder="you@example.com, other@example.com"
        info="Comma-separated addresses this alias forwards to"
        {...itemProps.destinations}
      />
      <Form.Checkbox
        label="Internal only"
        info="Only accept mail sent from addresses on this domain"
        {...itemProps.isInternal}
      />
    </Form>
  );
}
