package com.yomira.compartilhado;

//import do jakarta
import jakarta.persistence.Column;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;


// import do spring
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

//import do java
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@MappedSuperclass 
@EntityListeners(AuditingEntityListener.class)
public abstract class EntidadeBase {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @CreatedDate
    @Column(name = "criado_em", updatable = false, nullable = false)
    private Instant criadoEm;

    @LastModifiedDate
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    @Version
    @Column(name = "versao", nullable = false)
    private Long versao;

    // Getters
    public UUID getId(){
        return id;
    }

    public Instant getCriadoEm(){
        return criadoEm;
    }

    public Instant getAtualizadoEm(){
        return atualizadoEm;
    }

    public Long getVersao(){
        return versao;
    }

    @Override
    public boolean equals(Object o){
        if(this == o) return true;
        if(o == null || getClass() != o.getClass()) return false;
        EntidadeBase that = (EntidadeBase) o;
        return id != null && Objects.equals(id, that.id);
    }

    @Override
    public int hashCode(){
        return getClass().hashCode();
    }

}
