import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { QueueService } from './queue.service';
import { SupabaseService } from './supa.service';

describe('QueueService.clearCompleted', () => {
  let service: QueueService;
  let deleteRows: jasmine.Spy;
  let filters: Record<string, string>;
  let rows: { tenant_id: string; status: string }[];

  beforeEach(() => {
    rows = [
      { tenant_id: 'local-a', status: 'done' },
      { tenant_id: 'local-a', status: 'done' },
      { tenant_id: 'local-a', status: 'waiting' },
      { tenant_id: 'local-b', status: 'done' }
    ];
    filters = {};
    deleteRows = jasmine.createSpy('delete').and.callFake(() => {
      const response = Promise.resolve().then(() => {
        const before = rows.length;
        rows = rows.filter(row => !Object.entries(filters).every(([field, value]) =>
          row[field as keyof typeof row] === value
        ));
        return { count: before - rows.length, error: null };
      });
      const request = Object.assign(response, {
        eq: (field: string, value: string) => {
          filters[field] = value;
          return request;
        }
      });
      return request;
    });

    TestBed.configureTestingModule({
      providers: [{
        provide: SupabaseService,
        useValue: {
          client: {
            from: (table: string) => {
              expect(table).toBe('queue');
              return {
                select: () => ({ order: async () => ({ data: [], error: null }) }),
                delete: deleteRows
              };
            }
          }
        }
      }]
    });
    service = TestBed.inject(QueueService);
  });

  it('elimina solo los turnos terminados del local elegido y devuelve el recuento', async () => {
    expect(await firstValueFrom(service.clearCompleted('local-a'))).toBe(2);
    expect(deleteRows).toHaveBeenCalledWith({ count: 'exact' });
    expect(rows).toEqual([
      { tenant_id: 'local-a', status: 'waiting' },
      { tenant_id: 'local-b', status: 'done' }
    ]);
  });

  it('rechaza el borrado cuando falta el local', async () => {
    await expectAsync(firstValueFrom(service.clearCompleted('   '))).toBeRejectedWithError(/Selecciona un local/);
    expect(deleteRows).not.toHaveBeenCalled();
  });
});
