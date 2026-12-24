import { TestBed } from '@angular/core/testing';
import { AvatarComponent } from './avatar.component';

describe('AvatarComponent', () => {
  it('renders initials and an online indicator', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name', 'alice');
    fixture.componentRef.setInput('presence', true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.face')?.textContent?.trim()).toBe('AL');
    expect(el.querySelector('.presence.online')).not.toBeNull();
  });

  it('hides the indicator when presence is null', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name', 'bob');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.presence')).toBeNull();
  });
});
