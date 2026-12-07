import { describe, expect, it } from "vitest";
import { ENDERECO_DO_SERVICE_WORKER, registrarServiceWorker } from "./registrar";

describe("registrarServiceWorker (D61)", () => {
  it("no build, registra o sw.js da pasta da página, sem cache HTTP para a conferência", async () => {
    const chamadas: unknown[][] = [];
    const registro = {
      register: async (...argumentos: unknown[]) => {
        chamadas.push(argumentos);
      },
    };
    expect(await registrarServiceWorker(true, registro)).toBe("registrado");
    expect(chamadas).toEqual([["./sw.js", { updateViaCache: "none" }]]);
    expect(ENDERECO_DO_SERVICE_WORKER).toBe("./sw.js");
  });

  it("fora do build não registra nada", async () => {
    let chamou = false;
    const registro = {
      register: async () => {
        chamou = true;
      },
    };
    expect(await registrarServiceWorker(false, registro)).toBe("fora_do_build");
    expect(chamou).toBe(false);
  });

  it("navegador sem service worker: segue sem registrar", async () => {
    expect(await registrarServiceWorker(true, undefined)).toBe("sem_suporte");
  });

  it("registro recusado (contexto inseguro, modo privado): não lança", async () => {
    const registro = {
      register: async () => {
        throw new DOMException("recusado", "SecurityError");
      },
    };
    expect(await registrarServiceWorker(true, registro)).toBe("falhou");
  });
});
