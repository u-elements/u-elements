// Angular server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.ts,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.ts and hydrated by ./ssr.client.ts
import { NgTemplateOutlet } from "@angular/common";
import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	InjectionToken,
	inject,
	type Provider,
	provideZonelessChangeDetection,
	signal,
} from "@angular/core";
import { provideClientHydration } from "@angular/platform-browser";
import {
	contentBefore,
	type HarnessConfig,
	handleChange,
	ids,
	inputAttrs,
	isChecked,
	isGroup,
	labelFor,
	listboxAttrs,
	popoverAttrs,
	tree,
} from "../../packages/u-listbox/u-listbox.harness";
import { AttrsDirective } from "./harness";

const CONFIG = new InjectionToken<HarnessConfig>("config");

// The same on the server and in the browser, as both render the page from the config in the url
export const providers = (cfg: HarnessConfig) => [
	provideZonelessChangeDetection(),
	provideClientHydration(),
	{ provide: CONFIG, useValue: cfg } as Provider,
];

@Component({
	selector: "app-root",
	standalone: true,
	imports: [NgTemplateOutlet, AttrsDirective],
	schemas: [CUSTOM_ELEMENTS_SCHEMA],
	template: `
		<form [id]="ids(cfg()).form" [attr.data-checked]="cfg().checked.join()">
			@if (labelFor(cfg()); as target) {
				<label [attr.for]="target">Country</label>
			}
			@if (contentBefore(cfg()) === 'input') {
				<u-listboxcontent [id]="ids(cfg()).content"></u-listboxcontent>
			}
			@if (cfg().input === 'outside') {
				<ng-container *ngTemplateOutlet="filter" />
			}
			@if (contentBefore(cfg()) === 'button') {
				<u-listboxcontent [id]="ids(cfg()).content"></u-listboxcontent>
			}
			@if (cfg().button) {
				<button type="button" [id]="ids(cfg()).button" [attr.popovertarget]="ids(cfg()).popover" [attr.aria-controls]="cfg().id">
					@if (cfg().placeholder === null) {
						Choose
					} @else {
						<u-listboxcontent [id]="ids(cfg()).placeholder">{{ cfg().placeholder }}</u-listboxcontent>
					}
				</button>
			}
			<div [attrs]="popoverAttrs(cfg())">
				@if (cfg().input === 'inside') {
					<ng-container *ngTemplateOutlet="filter" />
				}
				<u-listbox [attrs]="listboxAttrs(cfg())">
					<ul>
						@for (node of tree(cfg().options); track node.key) {
							@if (isGroup(node)) {
								<li>
									<strong>{{ node.title }}</strong>
									<ul>
										@for (option of node.options; track option.key) {
											<ng-container *ngTemplateOutlet="item; context: { $implicit: option }" />
										}
									</ul>
								</li>
							} @else {
								<ng-container *ngTemplateOutlet="item; context: { $implicit: node }" />
							}
						}
					</ul>
				</u-listbox>
			</div>
			<input [id]="ids(cfg()).after" aria-label="After" />
		</form>

		<ng-template #item let-option>
			<li>
				<label><input
					type="checkbox"
					[name]="cfg().id"
					[value]="option.key"
					[checked]="isChecked(cfg(), option)"
					(change)="onChange($event)"
				/>{{ option.text }}</label>
			</li>
		</ng-template>

		<ng-template #filter>
			<input [attrs]="inputAttrs(cfg())" />
		</ng-template>
	`,
})
export class Page {
	cfg = signal(inject(CONFIG));
	contentBefore = contentBefore;
	ids = ids;
	inputAttrs = inputAttrs;
	isChecked = isChecked;
	isGroup = isGroup;
	labelFor = labelFor;
	popoverAttrs = popoverAttrs;
	listboxAttrs = listboxAttrs;
	tree = tree;

	onChange(event: Event) {
		handleChange(event, this.cfg(), (checked) =>
			this.cfg.update((cfg) => ({ ...cfg, checked })),
		);
	}
}
