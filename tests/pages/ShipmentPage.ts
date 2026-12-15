import type { Locator, Page } from "@playwright/test";
import { RecordPages } from "./RecordPages";

export class ShipmentPage extends RecordPages {
  readonly status: Locator;
  readonly trackingNumber: Locator;
  readonly history: Locator;

  constructor(page: Page) {
    super(page, "shipments");
    this.status = page.getByTestId("shipment-status");
    this.trackingNumber = page.getByTestId("tracking-number");
    this.history = page.getByRole("region", { name: "Status history" }).getByRole("listitem");
  }

  async markAs(status: string, note = "") {
    if (note) await this.page.getByLabel("Note for the history").fill(note);
    await this.page.getByRole("button", { name: `Mark as ${status}` }).click();
  }
}
