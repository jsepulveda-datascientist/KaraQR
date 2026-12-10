import {Component} from '@angular/core';
import {StyleClassModule} from 'primeng/styleclass';
import {RouterModule} from '@angular/router';
import {ButtonModule} from "primeng/button";
import {RippleModule} from "primeng/ripple";

@Component({
    selector: 'topbar',
    standalone: true,
    imports: [RouterModule, StyleClassModule, ButtonModule, RippleModule],
    template: `<header class="fixed top-0 z-30 flex h-[68px] w-full items-center gap-3 bg-black/40 px-4 backdrop-blur-lg lg:gap-6 lg:px-8">
        <a routerLink="/" class="mr-auto flex shrink-0 items-center gap-2 text-xl font-bold text-white">
            <i class="pi pi-microphone text-primary-400" aria-hidden="true"></i>
            <span>KaraQR</span>
        </a>

        <button type="button" class="cursor-pointer p-2 text-white lg:hidden" aria-label="Menú de navegación" aria-controls="menu"
            pStyleClass="@next" enterFromClass="hidden" leaveToClass="hidden" [hideOnOutsideClick]="true">
            <i class="pi pi-bars text-xl" aria-hidden="true"></i>
        </button>

        <div id="menu" class="items-center grow hidden lg:flex absolute lg:static w-full lg:px-0 z-30 shadow lg:shadow-none animate-fadein bg-surface-0 lg:bg-transparent!" style="top: 68px; right: 0%">
            <ul class="list-none p-4 lg:p-0 m-0 ml-auto flex lg:items-center select-none flex-col lg:flex-row cursor-pointer">
                <li>
                    <a class="flex m-0 md:ml-8 px-0 py-4 lg:text-surface-0! text-surface-900 leading-normal" pStyleClass="#menu" enterFromClass="hidden" leaveToClass="hidden">
                        <span>HOME</span>
                    </a>
                </li>
                <li>
                    <a class="flex m-0 md:ml-8 px-0 py-4 lg:text-surface-0! text-surface-900 leading-normal" (click)="handleScroll('features')" pStyleClass="#menu" enterFromClass="hidden" leaveToClass="hidden">
                        <span>FEATURES</span>
                    </a>
                </li>
                <li>
                    <a class="flex m-0 md:ml-8 px-0 py-4 lg:text-surface-0! text-surface-900 leading-normal" (click)="handleScroll('collaboration')" pStyleClass="#menu" enterFromClass="hidden" leaveToClass="hidden">
                        <span>COLLABORATION</span>
                    </a>
                </li>
                <li>
                    <a class="flex m-0 md:ml-8 px-0 py-4 lg:text-surface-0! text-surface-900 leading-normal" (click)="handleScroll('events')" pStyleClass="#menu" enterFromClass="hidden" leaveToClass="hidden">
                        <span>EVENTS</span>
                    </a>
                </li>
                <li>
                    <a class="flex m-0 md:ml-8 px-0 py-4 lg:text-surface-0! text-surface-900 leading-normal" (click)="handleScroll('video')" pStyleClass="#menu" enterFromClass="hidden" leaveToClass="hidden">
                        <span>VIDEO</span>
                    </a>
                </li>
            </ul>
        </div>

        <a pButton pRipple routerLink="/cliente/login" size="small" class="shrink-0 whitespace-nowrap">
            <i pButtonIcon class="pi pi-sign-in" aria-hidden="true"></i>
            <span pButtonLabel>Iniciar sesión</span>
        </a>
    </header>`
})
export class Topbar {
    handleScroll(id: string) {
        const element = document.getElementById(id);
        if (element) {
            setTimeout(() => {
                element.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' });
            }, 200);
        }
    }
}
