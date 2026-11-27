package com.yomira.administracao;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LogAuditoriaAdminRepositorio extends JpaRepository<LogAuditoriaAdmin, UUID> {

    Page<LogAuditoriaAdmin> findAllByOrderByCriadoEmDesc(Pageable paginacao);

}
