import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactionsDisplayComponent } from './reactions-display.component';
import { ReactionsService } from '../../../core/services/reactions.service';
import { BehaviorSubject } from 'rxjs';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

describe('ReactionsDisplayComponent', () => {
  let component: ReactionsDisplayComponent;
  let fixture: ComponentFixture<ReactionsDisplayComponent>;
  let mockReactionsService: jasmine.SpyObj<ReactionsService>;

  beforeEach(async () => {
    // Mock del ReactionsService
    mockReactionsService = jasmine.createSpyObj('ReactionsService', [
      'connect',
      'disconnect',
      'clearFeed',
      'resetStats',
      'getChannelInfo',
      'isChannelConnected'
    ]);

    // Mock de los observables
    mockReactionsService.stats$ = new BehaviorSubject({
      love: 0,
      fire: 0,
      clap: 0,
      music: 0,
      rock: 0,
      mindblown: 0,
      guitar: 0,
      electric: 0,
      loud: 0,
      cool: 0,
      praise: 0,
      totalComments: 0
    });
    
    mockReactionsService.feed$ = new BehaviorSubject([]);
    mockReactionsService.connection$ = new BehaviorSubject(false);
    mockReactionsService.connect.and.resolveTo({ success: true });
    mockReactionsService.disconnect.and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [ReactionsDisplayComponent],
      providers: [
        provideNoopAnimations(),
        { provide: ReactionsService, useValue: mockReactionsService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReactionsDisplayComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should connect to reactions on init when autoConnect is true', async () => {
    fixture.componentRef.setInput('tenantId', 'test-tenant');
    fixture.detectChanges();
    
    expect(mockReactionsService.connect).toHaveBeenCalledWith('test-tenant');
  });

  it('connects once per tenant and stops on destroy', () => {
    fixture.componentRef.setInput('tenantId', 'first');
    fixture.detectChanges();
    fixture.detectChanges();
    fixture.componentRef.setInput('tenantId', 'second');
    fixture.detectChanges();

    expect(mockReactionsService.connect.calls.allArgs()).toEqual([['first'], ['second']]);
    fixture.destroy();
    expect(mockReactionsService.disconnect).toHaveBeenCalledTimes(1);
  });

  it('should not connect when tenantId is empty', async () => {
    component.autoConnect = true;
    component.tenantId = '';
    
    await component.connectToReactions();
    
    expect(mockReactionsService.connect).not.toHaveBeenCalled();
  });

  it('should clear feed when clearFeed is called', () => {
    component.clearFeed();
    
    expect(mockReactionsService.clearFeed).toHaveBeenCalled();
  });

  it('should format timestamp correctly', () => {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    const oneHourAgo = new Date(now.getTime() - 3600000);
    
    expect(component.formatTimestamp(now)).toBe('ahora');
    expect(component.formatTimestamp(oneMinuteAgo)).toBe('hace 1m');
    expect(component.formatTimestamp(oneHourAgo)).toBe('hace 1h');
  });
});
