// Angular harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from a keyed signal, checked and the filter value are bound as properties,
// and events are bound with (change), (click), (input), (reset) and (submit), which Angular attaches directly to the element
import "@angular/compiler"; // Must be imported before @angular/core for JIT
import { NgTemplateOutlet } from "@angular/common";
import { Component, CUSTOM_ELEMENTS_SCHEMA } from "@angular/core";
import "../../packages/u-listbox/u-listbox";
import {
	contentBefore,
	DEFAULTS,
	type HarnessConfig,
	handleChange,
	handleClick,
	handleInput,
	handleReset,
	handleSubmit,
	ids,
	inputAttrs,
	isChecked,
	isGroup,
	labelFor,
	listboxAttrs,
	tree,
} from "../../packages/u-listbox/u-listbox.harness";
import { AttrsDirective, bootstrapHarness, HarnessComponent } from "./harness";

@Component({
	selector: "app-root",
	standalone: true,
	imports: [NgTemplateOutlet, AttrsDirective],
	schemas: [CUSTOM_ELEMENTS_SCHEMA],
	template: `
		@for (cfg of cfgs(); track $index; let i = $index) {
			@if (cfg.mounted) {
				<form [id]="ids(cfg).form" (submit)="handleSubmit($event)" (reset)="onReset($event, cfg, i)">
					@if (labelFor(cfg); as target) {
						<label [attr.for]="target">Country</label>
					}
					@if (contentBefore(cfg) === 'input') {
						<u-listboxcontent [id]="ids(cfg).content"></u-listboxcontent>
					}
					@if (cfg.input === 'outside') {
						<ng-container *ngTemplateOutlet="filter; context: { $implicit: cfg, index: i }" />
					}
					@if (contentBefore(cfg) === 'button') {
						<u-listboxcontent [id]="ids(cfg).content"></u-listboxcontent>
					}
					@if (cfg.button) {
						<button type="button" [id]="ids(cfg).button" [attr.popovertarget]="cfg.id">
							@if (cfg.placeholder === null) {
								Choose
							} @else {
								<u-listboxcontent [id]="ids(cfg).placeholder">{{ cfg.placeholder }}</u-listboxcontent>
							}
						</button>
					}
					<u-listbox [attrs]="listboxAttrs(cfg)">
						@if (cfg.input === 'inside') {
							<ng-container *ngTemplateOutlet="filter; context: { $implicit: cfg, index: i }" />
						}
						<ul>
							@for (node of tree(cfg.options); track node.key) {
								@if (isGroup(node)) {
									<li>
										<strong>{{ node.title }}</strong>
										<ul>
											@for (option of node.options; track option.key) {
												<ng-container *ngTemplateOutlet="item; context: { $implicit: option, cfg, index: i }" />
											}
										</ul>
									</li>
								} @else {
									<ng-container *ngTemplateOutlet="item; context: { $implicit: node, cfg, index: i }" />
								}
							}
						</ul>
						@if (cfg.reset) {
							<button type="reset" [id]="ids(cfg).reset">Reset</button>
						}
					</u-listbox>
					<input [id]="ids(cfg).after" aria-label="After" />
					<button type="submit">Send</button>
				</form>
			}
		}

		<ng-template #item let-option let-cfg="cfg" let-i="index">
			<li>
				@if (cfg.type === 'link') {
					<a [attr.href]="'#' + option.key" [hidden]="!!option.hidden">{{ option.text }}</a>
				} @else {
					<label [hidden]="!!option.hidden"><input
						[type]="cfg.type"
						[name]="cfg.id"
						[value]="option.key"
						[disabled]="!!option.disabled"
						[checked]="isChecked(cfg, option)"
						(change)="onChange($event, cfg, i)"
						(click)="handleClick($event, cfg)"
					/>{{ option.text }}</label>
				}
			</li>
		</ng-template>

		<ng-template #filter let-cfg let-i="index">
			@for (key of [cfg.inputKey]; track key) {
				<input [attrs]="inputAttrs(cfg)" [value]="cfg.value" (input)="onInput($event, cfg, i)" />
			}
			@if (cfg.clear) {
				<button type="reset" [id]="ids(cfg).clear" aria-label="Clear">×</button>
			}
		</ng-template>
	`,
})
class App extends HarnessComponent<HarnessConfig> {
	contentBefore = contentBefore;
	handleClick = handleClick;
	handleSubmit = handleSubmit;
	ids = ids;
	inputAttrs = inputAttrs;
	isChecked = isChecked;
	isGroup = isGroup;
	labelFor = labelFor;
	listboxAttrs = listboxAttrs;
	tree = tree;

	onChange(event: Event, cfg: HarnessConfig, index: number) {
		handleChange(event, cfg, (checked) => this.patch(index, { checked }));
	}
	onInput(event: Event, cfg: HarnessConfig, index: number) {
		handleInput(event, cfg, (patch) => this.patch(index, patch));
	}
	onReset(event: Event, cfg: HarnessConfig, index: number) {
		handleReset(event, cfg, (patch) => this.patch(index, patch));
	}
}

bootstrapHarness(App, DEFAULTS);
