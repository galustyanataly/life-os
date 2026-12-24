import { Component, type ReactNode } from "react";
export class RouteErrorBoundary extends Component<
  { readonly children: ReactNode },
  { readonly hasError: boolean }
> {
  public state = { hasError: false };
  public static getDerivedStateFromError() {
    return { hasError: true };
  }
  public render(): ReactNode {
    return this.state.hasError ? (
      <section className="surface-card">
        <h1>Ошибка загрузки раздела</h1>
      </section>
    ) : (
      this.props.children
    );
  }
}
