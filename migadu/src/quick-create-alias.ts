import { Clipboard, LaunchProps, showHUD, showToast, Toast } from "@raycast/api";
import { createAlias, getDefaultDestinations, getDomain, randomLocalPart, validateLocalPart } from "./api";

export default async function Command(props: LaunchProps<{ arguments: Arguments.QuickCreateAlias }>) {
  const localPart = props.arguments.localPart?.trim() || randomLocalPart();

  const invalid = validateLocalPart(localPart);
  if (invalid) {
    await showToast({ style: Toast.Style.Failure, title: "Invalid alias", message: invalid });
    return;
  }

  const toast = await showToast({ style: Toast.Style.Animated, title: "Creating alias…" });
  try {
    const alias = await createAlias(getDomain(), { localPart, destinations: getDefaultDestinations() });
    await Clipboard.copy(alias.address);
    await toast.hide();
    await showHUD(`Copied ${alias.address}`);
  } catch (error) {
    toast.style = Toast.Style.Failure;
    toast.title = "Failed to create alias";
    toast.message = error instanceof Error ? error.message : String(error);
  }
}
