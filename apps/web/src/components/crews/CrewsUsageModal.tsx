import {
  createContext,
  useContext,
  useImperativeHandle,
  type ComponentProps,
  type ReactNode,
} from "react";

import {
  AppRouteModal as UpstreamAppRouteModal,
  AppRouteModalClose as UpstreamAppRouteModalClose,
} from "../AppRouteModal";

/** Set around a modal page to draw it in place. The value runs when the page closes itself. */
export const InlineAppModalContext = createContext<(() => void) | null>(null);

/** The app's route modal, or its contents in place inside `InlineAppModalContext`. */
export function AppRouteModal(props: ComponentProps<typeof UpstreamAppRouteModal>) {
  const close = useContext(InlineAppModalContext);
  if (close === null) return <UpstreamAppRouteModal {...props} />;
  return (
    <InlineAppModal actionsRef={props.actionsRef} close={close}>
      {props.children}
    </InlineAppModal>
  );
}

function InlineAppModal(props: {
  actionsRef: ComponentProps<typeof UpstreamAppRouteModal>["actionsRef"];
  close: () => void;
  children: ReactNode;
}) {
  const { close } = props;
  useImperativeHandle(props.actionsRef, () => ({ close, unmount: close }), [close]);
  return <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">{props.children}</div>;
}

export function AppRouteModalClose() {
  return useContext(InlineAppModalContext) === null ? <UpstreamAppRouteModalClose /> : null;
}
