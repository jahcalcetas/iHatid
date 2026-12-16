import { Component, HostListener, signal } from '@angular/core';

import { RouterOutlet } from '@angular/router';

import { Sidebar } from '../../shared/components/sidebar/sidebar';
import { Header } from '../../shared/components/header/header';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, Sidebar, Header],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  protected readonly sidebarCollapsed = signal(false);

  protected readonly mobileSidebarOpen = signal(false);

  protected readonly isMobile = signal(window.innerWidth < 768);

  @HostListener('window:resize')
  onWindowResize(): void {
    this.isMobile.set(window.innerWidth < 768);

    if (!this.isMobile()) {
      this.mobileSidebarOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapePressed(): void {
    this.closeMobileSidebar();
  }

  toggleSidebar(): void {
    if (this.isMobile()) {
      this.mobileSidebarOpen.update((isOpen) => !isOpen);

      return;
    }

    this.sidebarCollapsed.update((isCollapsed) => !isCollapsed);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }
}
